// Butuh database kosong khusus pengujian: TEST_DATABASE_URL (isinya DIHAPUS)
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { q, tx, getPool } = await import('../lib/db.mjs');
const { SCHEMA, seed, TABLES } = await import('../lib/schema.mjs');
const L = await import('../lib/ledger.mjs');

test('audit', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  await tx(async (c) => { await c.query(`DROP TABLE IF EXISTS ${TABLES} CASCADE`); await c.query(SCHEMA); await seed(c, true); });
  const id = Object.fromEntries((await q('SELECT id,code FROM accounts')).map((a) => [a.code, a.id]));
  const entry = (dr, cr, v, more) => ({ userId: 1, date: '2026-12-20', description: 'uji', postNow: true, lines: [{ accountId: id[dr], debit: v }, { accountId: id[cr], credit: v }], ...more });
  const count = async () => (await q('SELECT count(*)::int n FROM journals'))[0].n;

  await t.test('20 posting bersamaan: nomor unik, tidak ada yang hilang', async () => {
    const n = await count();
    await Promise.all(Array.from({ length: 20 }, () => L.saveJournal(entry('6103', '1102', 100))));
    assert.equal(await count(), n + 20);
  });
  await t.test('kirim ganda hanya tercatat sekali', async () => {
    const n = await count();
    await Promise.all([1, 2, 3].map(() => L.saveJournal(entry('6103', '1102', 100, { requestId: 'sama' }))));
    assert.equal(await count(), n + 1);
  });
  await t.test('balik bersamaan hanya sekali', async () => {
    const j = await L.saveJournal(entry('6103', '1102', 100));
    const r = await Promise.allSettled([L.reverseJournal(j, 1, '2026-12-21'), L.reverseJournal(j, 1, '2026-12-21')]);
    assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
  });
  await t.test('hapus jurnal yang sudah diposting ditolak', async () => {
    const j = await L.saveJournal(entry('6103', '1102', 100));
    await assert.rejects(L.deleteDraft(j), /bukan draf/);
  });
  await t.test('jenis arus kas palsu ditolak', async () => {
    const e = entry('6103', '1102', 100); e.lines[1].activity = 'Palsu';
    await assert.rejects(L.saveJournal(e), /arus kas/);
  });
  await t.test('jatuh tempo sebelum tanggal transaksi ditolak', async () => {
    await assert.rejects(L.saveJournal(entry('1103', '4101', 100, { party: 'A', due: '2026-12-01' })), /Jatuh tempo/);
  });
  await getPool().end();
});
