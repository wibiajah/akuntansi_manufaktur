// Data bawaan: laba bulan ini Rp400.000, masih ada utang dan piutang.
import { build } from './transaksi.mjs';

// [tanggal, jenis, nilai, keterangan, tambahan]
const DATA = [
  [1, 'modal', 2000000, 'Setor modal awal', { pay: '1102' }],
  [2, 'beli', 1200000, 'Beli bahan baku secara utang', { pay: '2101', party: 'Toko Sumber Jaya', tempo: true }],
  [3, 'pakai', 900000, 'Bahan dipakai produksi'],
  [4, 'upah', 300000, 'Upah operator', { pay: '1102' }],
  [5, 'overhead', 200000, 'Listrik mesin', { pay: '1102' }],
  [6, 'bebanUpah', 300000, 'Upah masuk ke produksi'],
  [7, 'bebanPabrik', 200000, 'Biaya pabrik masuk ke produksi'],
  [8, 'selesai', 1400000, 'Barang selesai diproduksi'],
  [10, 'jual', 800000, 'Penjualan 1 (transfer)', { pay: '1102', hpp: 500000 }],
  [12, 'jual', 700000, 'Penjualan 2 (tunai)', { pay: '1101', hpp: 450000 }],
  [15, 'jual', 500000, 'Penjualan 3 (belum dibayar)', { pay: '1103', hpp: 300000, party: 'Bu Rina', tempo: true }],
  [18, 'listrik', 150000, 'Listrik dan internet kantor', { pay: '1102' }],
  [20, 'gaji', 200000, 'Gaji kantor', { pay: '1101' }],
  [22, 'bayar', 500000, 'Cicil utang bahan baku', { pay: '1102', party: 'Toko Sumber Jaya' }],
];

/** Isi transaksi contoh ke bulan berjalan. Dipanggil di dalam transaksi database, jurnal harus masih kosong. */
export async function isiContoh(c) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const month = today.slice(0, 8);
  const day = (d) => month + String(Math.min(d, Number(today.slice(8)))).padStart(2, '0');
  const end = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 0)).toISOString().slice(0, 10);
  const name = new Date(month + '01T00:00:00Z').toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  await c.query('INSERT INTO periods(name,start_date,end_date) VALUES ($1,$2,$3) ON CONFLICT (start_date) DO NOTHING', [name, month + '01', end]);
  const { rows: [p] } = await c.query('SELECT id FROM periods WHERE start_date=$1', [month + '01']);
  const { rows: [admin] } = await c.query("SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1");
  const { rows: acc } = await c.query('SELECT id, code, is_cash FROM accounts');
  let n = 0;
  for (const [d, type, amount, description, x = {}] of DATA) {
    const { rows: [j] } = await c.query("INSERT INTO journals(period_id,user_id,number,date,description,type,status,posted_at) VALUES ($1,$2,$3,$4,$5,'umum','posted',now()) RETURNING id",
      [p.id, admin.id, `JU-${String(++n).padStart(3, '0')}`, day(d), description]);
    for (const l of build(type, { amount, pay: x.pay, hpp: x.hpp })) {
      const a = acc.find((r) => r.code === l.code);
      await c.query('INSERT INTO journal_lines(journal_id,account_id,debit,credit,cash_activity) VALUES ($1,$2,$3,$4,$5)',
        [j.id, a.id, l.debit, l.credit, a.is_cash ? l.activity : null]);
    }
    if (x.party) await c.query('INSERT INTO bills(journal_id,party,due) VALUES ($1,$2,$3)', [j.id, x.party, x.tempo ? end : null]);
  }
}
