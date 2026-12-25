// Data contoh: laba bulan ini Rp400.000, masih ada utang dan piutang.
// Untuk database yang sudah berisi data. Database baru otomatis terisi.
// Pakai: node scripts/seed-contoh.mjs --hapus   (SEMUA jurnal lama dihapus, dicadangkan dulu)
import { existsSync } from 'node:fs';
import { getPool, q, tx } from '../lib/db.mjs';
import { reports } from '../lib/ledger.mjs';
import { isiContoh } from '../lib/contoh.mjs';

for (const f of ['.env.local', '.env']) if (existsSync(f)) process.loadEnvFile(f);

if (!process.argv.includes('--hapus')) {
  console.log('Seeder ini MENGHAPUS semua jurnal. Jalankan: node scripts/seed-contoh.mjs --hapus');
  process.exit(1);
}
console.log('Database:', new URL(process.env.DATABASE_URL).host);

await tx(async (c) => {
  const copy = `backup_${Date.now()}`;
  await c.query(`CREATE SCHEMA ${copy}`);
  for (const t of ['accounts', 'periods', 'journals', 'journal_lines', 'bills'])
    await c.query(`CREATE TABLE ${copy}.${t} AS TABLE public.${t}`);
  await c.query('DELETE FROM journals');
  await c.query("UPDATE periods SET status='open'");
  await isiContoh(c);
  console.log('Data lama dicadangkan di schema', copy);
});

const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
const [period] = await q('SELECT * FROM periods WHERE $1::date BETWEEN start_date AND end_date', [today]);
const r = await reports(period);
const rp = (v) => 'Rp' + v.toLocaleString('id-ID');
console.log(`Data contoh dicatat untuk ${period.name}`);
console.log('Laba bersih  :', rp(r.profit));
console.log('Kas dan bank :', rp(r.cashEnd));
console.log('Total aset   :', rp(r.totalAssets));
console.log('Liabilitas   :', rp(r.totalDebts));
await getPool().end();
