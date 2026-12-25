// Butuh database kosong khusus pengujian: TEST_DATABASE_URL
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const { q, tx, getPool } = await import('../lib/db.mjs');
const { SCHEMA, seed, TABLES } = await import('../lib/schema.mjs');
const L = await import('../lib/ledger.mjs');

const dec = async () => (await q("SELECT * FROM periods WHERE start_date='2026-12-01'"))[0];
const acc = async (code) => (await q('SELECT id FROM accounts WHERE code=$1', [code]))[0].id;
const entry = async (date, dr, cr, v) => ({ userId: 1, date, description: 'uji', postNow: true,
  lines: [{ accountId: await acc(dr), debit: v }, { accountId: await acc(cr), credit: v }] });

test('buku besar', { skip: !process.env.TEST_DATABASE_URL }, async (t) => {
  await tx(async (c) => { await c.query(`DROP TABLE IF EXISTS ${TABLES} CASCADE`); await c.query(SCHEMA); await seed(c, true); });
  await t.test('angka sama dengan Excel v4', async () => {
    const r = await L.reports(await dec());
    assert.deepEqual([r.totalAssets, r.totalRight, r.profit, r.cashEnd], [77580000, 77580000, 1326000, 46380000]);
    assert.deepEqual(r.flow.map((f) => f.v), [-4620000, -24000000, 75000000]);
  });
  await t.test('menolak tidak seimbang, stok minus, dan luar periode', async () => {
    const e = await entry('2026-12-20', '6103', '1102', 1000);
    e.lines[1].credit = 900;
    await assert.rejects(L.saveJournal(e), /tidak seimbang/);
    await assert.rejects(L.saveJournal(await entry('2026-12-20', '5101', '1106', 99000000)), /minus/);
    await assert.rejects(L.saveJournal(await entry('2025-01-01', '6103', '1102', 1000)), /periode/);
    assert.equal((await q('SELECT count(*)::int n FROM journals'))[0].n, 22);
  });
  await t.test('jurnal balik hanya sekali', async () => {
    const id = await L.saveJournal(await entry('2026-12-20', '6103', '1102', 1000));
    await L.reverseJournal(id, 1, '2026-12-25');
    await assert.rejects(L.reverseJournal(id, 1, '2026-12-25'), /sudah pernah/);
    assert.equal((await L.reports(await dec())).profit, 1326000);
  });
  await t.test('bulan berikutnya dibuat otomatis', async () => {
    const next = (await q("SELECT to_char(current_date + 20,'YYYY-MM-DD') d"))[0].d;
    if (next > '2026-12-31') await L.saveJournal(await entry(next, '1101', '1102', 1000));
  });
  await t.test('tutup periode', async () => {
    await L.closePeriod((await dec()).id, 1);
    const r = await L.reports(await dec());
    assert.deepEqual([r.profit, r.totalAssets, r.totalRight], [1326000, 77580000, 77580000]);
    assert.ok(!r.equity.some((x) => x.name === 'Laba belum ditutup'));
    await assert.rejects(L.saveJournal(await entry('2026-12-20', '6103', '1102', 1000)), /ditutup/);
    await L.saveJournal(await entry('2027-01-05', '6103', '1102', 1000));
  });
  await getPool().end();
});
