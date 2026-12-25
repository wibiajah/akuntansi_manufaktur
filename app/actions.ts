'use server';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createSession, requireUser } from '@/lib/auth';
import { q, tx } from '@/lib/db.mjs';
import * as L from '@/lib/ledger.mjs';
import { seed, TABLES } from '@/lib/schema.mjs';
import { isiContoh } from '@/lib/contoh.mjs';

const back = (path: string, key: 'ok' | 'error', msg: string) => `${path}?${key}=${encodeURIComponent(msg)}`;

/** Jalankan aksi lalu kembali ke halaman asal dengan pesan. */
async function run(path: string, ok: string, fn: () => Promise<unknown>) {
  let url = back(path, 'ok', ok);
  try { await fn(); } catch (e) {
    if (!(e instanceof L.UserError)) { console.error(e); url = back(path, 'error', 'Gagal menyimpan. Coba lagi.'); }
    else url = back(path, 'error', e.message);
  }
  revalidatePath('/', 'layout');
  redirect(url);
}

export async function login(form: FormData) {
  const [u] = await q('SELECT * FROM users WHERE email=$1', [String(form.get('email')).trim().toLowerCase()]);
  if (!u || !(await bcrypt.compare(String(form.get('password')), u.password_hash))) redirect(back('/login', 'error', 'Email atau password salah.'));
  await createSession(u);
  redirect('/?masuk=1');
}

export async function logout() {
  (await cookies()).delete('sesi');
  redirect('/login');
}

export async function saveJournal(_: { error: string }, form: FormData): Promise<{ error: string }> {
  const user = await requireUser('admin', 'staf');
  const ids = form.getAll('account'), debit = form.getAll('debit'), credit = form.getAll('credit'), act = form.getAll('activity');
  const lines = ids.map((id, i) => ({ accountId: Number(id), debit: Number(debit[i] || 0), credit: Number(credit[i] || 0), activity: String(act[i]) }))
    .filter((l) => l.accountId || l.debit || l.credit);
  const postNow = form.get('intent') === 'post';
  try {
    const date = String(form.get('date'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Isi tanggal.' };
    await L.saveJournal({ userId: user.id, date, description: String(form.get('description')).slice(0, 200), lines, postNow, party: String(form.get('party') ?? '').trim().slice(0, 100), due: String(form.get('due') ?? ''), requestId: String(form.get('request') ?? '').slice(0, 64) });
  } catch (e) {
    if (e instanceof L.UserError) return { error: e.message };
    console.error(e);
    return { error: 'Gagal menyimpan. Periksa nilai yang diisi.' };
  }
  revalidatePath('/', 'layout');
  redirect(back('/jurnal', 'ok', postNow ? 'Jurnal diposting.' : 'Draf disimpan.'));
}

export async function postDraft(form: FormData) {
  await requireUser('admin', 'staf');
  await run('/jurnal', 'Jurnal diposting.', () => L.postJournal(Number(form.get('id'))));
}
export async function removeDraft(form: FormData) {
  await requireUser('admin', 'staf');
  await run('/jurnal', 'Draf dihapus.', () => L.deleteDraft(Number(form.get('id'))));
}
export async function reverse(form: FormData) {
  const user = await requireUser('admin', 'staf');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  await run('/jurnal', 'Jurnal balik diposting.', () => L.reverseJournal(Number(form.get('id')), user.id, today));
}
export async function closePeriod(form: FormData) {
  const user = await requireUser('admin');
  await run('/periode', 'Periode ditutup.', () => L.closePeriod(Number(form.get('id')), user.id));
}

export async function addAccount(form: FormData) {
  await requireUser('admin');
  await run('/akun', 'Akun ditambahkan.', async () => {
    const code = String(form.get('code')).trim(), name = String(form.get('name')).trim(), category = String(form.get('category'));
    if (!/^\d{4}$/.test(code) || !name) throw new L.UserError('Kode harus 4 angka dan nama wajib diisi.');
    if (!(await q('SELECT 1 FROM accounts WHERE category=$1 LIMIT 1', [category])).length) throw new L.UserError('Kelompok akun tidak dikenal.');
    const cash = form.get('cash') === 'on';
    if (cash && category !== 'Aset Lancar') throw new L.UserError('Akun kas atau bank harus di kelompok Aset Lancar.');
    const rows = await q('INSERT INTO accounts(code,name,category,normal_balance,is_cash) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (code) DO NOTHING RETURNING id',
      [code, name, category, form.get('normal') === 'K' ? 'K' : 'D', cash]);
    if (!rows.length) throw new L.UserError('Kode akun sudah dipakai.');
  });
}
export async function toggleAccount(form: FormData) {
  await requireUser('admin');
  await run('/akun', 'Status akun diubah.', () => q('UPDATE accounts SET is_active = NOT is_active WHERE id=$1', [Number(form.get('id'))]));
}

export async function resetDemo() {
  await requireUser('admin');
  if (process.env.DEMO_MODE !== 'true') redirect(back('/periode', 'error', 'Reset data hanya tersedia di mode demo.'));
  await run('/periode', 'Data demo dikembalikan.', () => tx(async (c: any) => {
    await c.query(`TRUNCATE ${TABLES} RESTART IDENTITY CASCADE`);
    await seed(c);
  }));
}

/** Cadangkan lalu hapus semua jurnal. */
async function kosongkan(c: any) {
  const copy = `backup_${Date.now()}`;
  await c.query(`CREATE SCHEMA ${copy}`);
  for (const t of ['accounts', 'periods', 'journals', 'journal_lines', 'bills'])
    await c.query(`CREATE TABLE ${copy}.${t} AS TABLE public.${t}`);
  await c.query('DELETE FROM journals');
  await c.query("UPDATE periods SET status='open'");
}

export async function loadSample() {
  await requireUser('admin');
  let url = '/?contoh=1';
  try {
    await tx(async (c: any) => {
      await kosongkan(c);
      await isiContoh(c);
    });
  } catch (e) {
    console.error(e);
    url = back('/', 'error', 'Gagal mengisi data contoh. Data lama tidak berubah.') + '&contoh=1';
  }
  revalidatePath('/', 'layout');
  redirect(url);
}

export async function startEmpty(form: FormData) {
  await requireUser('admin');
  if (form.get('confirm') !== 'KOSONGKAN') redirect('/?masuk=1');
  let url = '/?tur=1';
  try {
    await tx(async (c: any) => {
      await kosongkan(c);
    });
  } catch (e) {
    console.error(e);
    url = back('/', 'error', 'Gagal mengosongkan data. Data lama tidak berubah.');
  }
  revalidatePath('/', 'layout');
  redirect(url);
}

export async function saveNote(form: FormData) {
  await requireUser('admin');
  await q('INSERT INTO notes(id,body) VALUES (1,$1) ON CONFLICT (id) DO UPDATE SET body=$1', [String(form.get('body')).slice(0, 5000)]);
  revalidatePath('/laporan');
}
