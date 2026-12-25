import { q, tx } from './db.mjs';

export class UserError extends Error {}
const fail = (m) => { throw new UserError(m); };
export const cents = (v) => Math.round(Number(v || 0) * 100);
const NOMINAL = ['Pendapatan', 'Kontra Pendapatan', 'Beban Pokok', 'Biaya Produksi', 'Beban Operasional', 'Beban Pajak'];

async function openPeriod(c, date) {
  const find = () => c.query('SELECT * FROM periods WHERE $1::date BETWEEN start_date AND end_date', [date]);
  let { rows } = await find();
  if (!rows[0]) { // bulan baru setelah periode terakhir dibuat otomatis, paling jauh sebulan ke depan
    // bulan yang terlewat boleh dibuat, asal setelah periode pertama dan setelah periode terakhir yang ditutup
    const { rows: [x] } = await c.query(`SELECT $1::date >= min(start_date) AND $1::date <= current_date + 31
      AND $1::date > coalesce(max(end_date) FILTER (WHERE status='closed'), '1900-01-01') AS boleh FROM periods`, [date]);
    if (x.boleh) { await addPeriod(c, date.slice(0, 7) + '-01'); ({ rows } = await find()); }
  }
  if (!rows[0]) fail('Tanggal di luar periode yang tersedia.');
  if (rows[0].status !== 'open') fail(`Periode ${rows[0].name} sudah ditutup.`);
  return rows[0];
}

function addPeriod(c, start) {
  const name = new Date(start + 'T00:00:00Z').toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return c.query("INSERT INTO periods(name,start_date,end_date) VALUES ($1,$2::date,($2::date + interval '1 month' - interval '1 day')::date) ON CONFLICT (start_date) DO NOTHING", [name, start]);
}

async function nextNumber(c, prefix) {
  const { rows } = await c.query("SELECT coalesce(max(split_part(number,'-',2)::int),0)+1 AS n FROM journals WHERE number LIKE $1", [prefix + '-%']);
  return `${prefix}-${String(rows[0].n).padStart(3, '0')}`;
}

async function insert(c, { period, userId, prefix, date, description, type, reversalOf, lines }) {
  const { rows } = await c.query('INSERT INTO journals(period_id,user_id,number,date,description,type,reversal_of_id) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
    [period, userId, await nextNumber(c, prefix), date, description, type, reversalOf ?? null]);
  for (const l of lines)
    await c.query('INSERT INTO journal_lines(journal_id,account_id,debit,credit,cash_activity) VALUES ($1,$2,$3,$4,$5)',
      [rows[0].id, l.accountId, l.debit || 0, l.credit || 0, l.activity || null]);
  return rows[0].id;
}

/** Posting: cek periode, keseimbangan, lalu stok. Gagal = seluruh transaksi dibatalkan. */
async function post(c, id) {
  const { rows: [j] } = await c.query('SELECT * FROM journals WHERE id=$1', [id]);
  if (!j || j.status !== 'draft') fail('Jurnal tidak ditemukan atau sudah diposting.');
  await openPeriod(c, j.date);
  const { rows: [s] } = await c.query('SELECT count(*)::int n, coalesce(sum(debit),0) d, coalesce(sum(credit),0) k FROM journal_lines WHERE journal_id=$1', [id]);
  if (s.n < 2) fail('Jurnal minimal 2 baris.');
  if (cents(s.d) !== cents(s.k)) fail('Debit dan kredit tidak seimbang.');
  await c.query("UPDATE journals SET status='posted', posted_at=now() WHERE id=$1", [id]);
  // saldo persediaan dicek per tanggal, mulai dari tanggal jurnal ini
  const { rows: minus } = await c.query(`SELECT name, to_char(date,'DD/MM/YYYY') tgl FROM (
      SELECT a.name, j.date, sum(sum(l.debit-l.credit)) OVER (PARTITION BY a.id ORDER BY j.date) saldo
      FROM journal_lines l JOIN journals j ON j.id=l.journal_id AND j.status='posted' JOIN accounts a ON a.id=l.account_id
      WHERE a.is_inventory AND a.id IN (SELECT account_id FROM journal_lines WHERE journal_id=$1)
      GROUP BY a.id, a.name, j.date) t
    WHERE saldo < 0 AND date >= $2 ORDER BY date LIMIT 1`, [id, j.date]);
  if (minus.length) fail(`${minus[0].name} akan bersaldo minus pada ${minus[0].tgl}.`);
}

export const postJournal = (id) => tx((c) => post(c, id));

export function saveJournal({ userId, date, description, lines, postNow, party, due, requestId }) {
  return tx(async (c) => {
    if (requestId) { // kiriman yang sama (klik ganda, jaringan diulang) hanya dicatat sekali
      const { rows: [old] } = await c.query('SELECT id FROM journals WHERE request_id=$1', [requestId]);
      if (old) return old.id;
    }
    if (lines.length > 100) fail('Maksimal 100 baris per jurnal.');
    if (due && due < date) fail('Jatuh tempo tidak boleh sebelum tanggal transaksi.');
    if (lines.some((l) => l.activity && !['Operasi', 'Investasi', 'Pendanaan'].includes(l.activity))) fail('Jenis arus kas tidak dikenal.');
    const period = await openPeriod(c, date);
    const { rows: accounts } = await c.query('SELECT id, is_cash FROM accounts WHERE is_active');
    const byId = new Map(accounts.map((a) => [a.id, a]));
    if (lines.length < 2) fail('Isi minimal 2 baris jurnal.');
    for (const l of lines) {
      if (!byId.has(l.accountId)) fail('Pilih akun di setiap baris.');
      const d = cents(l.debit), k = cents(l.credit);
      if (!(d >= 0 && k >= 0) || (d > 0) === (k > 0)) fail('Tiap baris diisi debit atau kredit saja, lebih dari nol.');
    }
    // Transfer antar kas/bank bukan arus kas.
    const transfer = lines.every((l) => byId.get(l.accountId).is_cash);
    for (const l of lines) l.activity = byId.get(l.accountId).is_cash && !transfer ? l.activity || 'Operasi' : null;
    const id = await insert(c, { period: period.id, userId, prefix: 'JU', date, description, type: 'umum', lines });
    if (requestId) await c.query('UPDATE journals SET request_id=$1 WHERE id=$2', [requestId, id]);
    if (party) await c.query('INSERT INTO bills(journal_id,party,due) VALUES ($1,$2,$3)', [id, party, due || null]);
    if (postNow) await post(c, id);
    return id;
  });
}

export function deleteDraft(id) {
  return tx(async (c) => {
    const { rowCount } = await c.query("DELETE FROM journals WHERE id=$1 AND status='draft'", [id]);
    if (!rowCount) fail('Jurnal ini bukan draf lagi. Muat ulang halaman.');
  });
}

export function reverseJournal(id, userId, date) {
  return tx(async (c) => {
    const { rows: [j] } = await c.query('SELECT * FROM journals WHERE id=$1', [id]);
    if (!j || j.status !== 'posted' || j.type === 'penutup' || j.type === 'balik') fail('Jurnal ini tidak bisa dibalik.');
    const { rows: used } = await c.query('SELECT 1 FROM journals WHERE reversal_of_id=$1', [id]);
    if (used.length) fail('Jurnal ini sudah pernah dibalik.');
    if (date < j.date) date = j.date;
    const period = await openPeriod(c, date);
    const { rows } = await c.query('SELECT * FROM journal_lines WHERE journal_id=$1 ORDER BY id', [id]);
    const newId = await insert(c, { period: period.id, userId, prefix: 'JB', date, description: `Balik ${j.number}`, type: 'balik', reversalOf: id,
      lines: rows.map((l) => ({ accountId: l.account_id, debit: l.credit, credit: l.debit, activity: l.cash_activity })) });
    await post(c, newId);
  });
}

export function closePeriod(periodId, userId) {
  return tx(async (c) => {
    const { rows: [p] } = await c.query('SELECT * FROM periods WHERE id=$1', [periodId]);
    if (!p || p.status !== 'open') fail('Periode tidak bisa ditutup.');
    const { rows: [chk] } = await c.query(`SELECT (SELECT count(*) FROM periods WHERE status='open' AND start_date < $1)::int earlier,
      (SELECT count(*) FROM journals WHERE status='draft' AND period_id=$2)::int drafts`, [p.start_date, p.id]);
    if (chk.earlier) fail('Tutup periode sebelumnya lebih dulu.');
    if (chk.drafts) fail('Posting atau hapus semua draf di periode ini lebih dulu.');

    const { rows: acc } = await c.query('SELECT id, code FROM accounts');
    const idOf = (code) => acc.find((a) => a.code === code).id;
    const { rows: bal } = await c.query(`SELECT a.id, sum(l.debit-l.credit) net FROM journal_lines l JOIN journals j ON j.id=l.journal_id JOIN accounts a ON a.id=l.account_id
      WHERE j.status='posted' AND j.date <= $1 AND a.category = ANY($2) GROUP BY a.id HAVING sum(l.debit-l.credit) <> 0 ORDER BY a.id`, [p.end_date, NOMINAL]);
    const side = (accountId, c_) => ({ accountId, debit: c_ > 0 ? c_ / 100 : 0, credit: c_ < 0 ? -c_ / 100 : 0 });
    const close = async (lines, description) => {
      const id = await insert(c, { period: p.id, userId, prefix: 'JP', date: p.end_date, description, type: 'penutup', lines });
      await post(c, id);
    };
    if (bal.length) {
      const lines = bal.map((b) => side(b.id, -cents(b.net)));
      const total = bal.reduce((t, b) => t + cents(b.net), 0); // positif = rugi
      if (total !== 0) lines.push(side(idOf('3301'), total));
      await close(lines, `Menutup pendapatan dan beban ${p.name}`);
      if (total !== 0) await close([side(idOf('3301'), -total), side(idOf('3201'), total)], `Memindahkan laba rugi ${p.name} ke Laba Ditahan`);
    }
    await c.query("UPDATE periods SET status='closed' WHERE id=$1", [p.id]);
    const { rows: [n] } = await c.query('SELECT ($1::date + 1) AS s', [p.end_date]);
    await addPeriod(c, n.s);
  });
}

/** Saldo per akun (debit - kredit) untuk rentang tanggal. */
export function balances({ from = '1900-01-01', to, closing = true }) {
  return q(`SELECT a.id, a.code, a.name, a.category, a.normal_balance, a.is_cash,
      coalesce(sum(l.debit),0) debit, coalesce(sum(l.credit),0) credit
    FROM accounts a LEFT JOIN (journal_lines l JOIN journals j ON j.id=l.journal_id AND j.status='posted' AND j.date BETWEEN $1 AND $2 AND ($3 OR j.type <> 'penutup'))
      ON l.account_id=a.id
    GROUP BY a.id ORDER BY a.code`, [from, to, closing]);
}

export async function reports(period) {
  const move = await balances({ from: period.start_date, to: period.end_date, closing: false });
  const cum = await balances({ to: period.end_date });
  const net = (r) => (cents(r.debit) - cents(r.credit)) / 100;
  const sum = (rows) => rows.reduce((t, r) => t + cents(r.v), 0) / 100;
  const pick = (rows, cats, sign) => rows.filter((r) => cats.includes(r.category)).map((r) => ({ name: r.name, code: r.code, v: sign * net(r) || 0 })).filter((r) => r.v);

  const sales = pick(move, ['Pendapatan', 'Kontra Pendapatan'], -1);
  const cogs = pick(move, ['Beban Pokok', 'Biaya Produksi'], 1);
  const opex = pick(move, ['Beban Operasional'], 1);
  const tax = pick(move, ['Beban Pajak'], 1);
  const profit = sum([{ v: sum(sales) }, { v: -sum(cogs) }, { v: -sum(opex) }, { v: -sum(tax) }]);

  const assets = pick(cum, ['Aset Lancar', 'Aset Tetap', 'Kontra Aset Tetap'], 1);
  const debts = pick(cum, ['Liabilitas Jangka Pendek'], -1);
  const equity = pick(cum, ['Ekuitas', 'Akun Perantara Penutup'], -1);
  const open = sum(pick(cum, NOMINAL, -1)); // laba yang belum ditutup
  if (open) equity.push({ name: 'Laba belum ditutup', code: '', v: open });

  const flows = await q(`SELECT l.cash_activity k, sum(l.debit-l.credit) v FROM journal_lines l JOIN journals j ON j.id=l.journal_id
    WHERE j.status='posted' AND j.date BETWEEN $1 AND $2 AND l.cash_activity IS NOT NULL GROUP BY 1`, [period.start_date, period.end_date]);
  const flow = ['Operasi', 'Investasi', 'Pendanaan'].map((k) => ({ name: `Arus kas ${k.toLowerCase()}`, v: Number(flows.find((f) => f.k === k)?.v || 0) }));
  const cashAt = cum.filter((r) => r.is_cash);
  const cashEnd = sum(cashAt.map((r) => ({ v: net(r) })));
  const cashStart = sum([{ v: cashEnd }, { v: -sum(flow) }]);

  const capital = sum(equity);
  return { sales, cogs, opex, tax, profit, assets, debts, equity, flow, cashStart, cashEnd,
    totalAssets: sum(assets), totalDebts: sum(debts), totalEquity: capital, totalRight: sum([{ v: sum(debts) }, { v: capital }]) };
}
