const CASH = { 1102: 'Bank', 1101: 'Kas' };
// d/k: kode akun, '*' = cara bayar yang dipilih
export const TYPES = {
  beli: { label: 'Beli bahan baku', d: '1104', k: '*', pay: { ...CASH, 2101: 'Utang (belum dibayar)' }, ppn: '1107' },
  pakai: { label: 'Bahan baku dipakai produksi', d: '1105', k: '1104' },
  upah: { label: 'Upah operator', d: '5102', k: '*', pay: { ...CASH, 2103: 'Belum dibayar' } },
  overhead: { label: 'Biaya pabrik (listrik mesin, perawatan)', d: '5103', k: '*', pay: CASH },
  bebanUpah: { label: 'Masukkan upah operator ke produksi', d: '1105', k: '5102' },
  bebanPabrik: { label: 'Masukkan biaya pabrik ke produksi', d: '1105', k: '5103' },
  selesai: { label: 'Barang selesai diproduksi', d: '1106', k: '1105' },
  jual: { label: 'Jual barang', d: '*', k: '4101', pay: { ...CASH, 1103: 'Piutang (dibayar nanti)' }, ppn: '2102', hpp: true },
  modal: { label: 'Setor modal', d: '*', k: '3101', pay: CASH, activity: 'Pendanaan' },
  bayar: { label: 'Bayar utang usaha', d: '2101', k: '*', pay: CASH },
  terima: { label: 'Terima pelunasan piutang', d: '*', k: '1103', pay: CASH },
  gaji: { label: 'Gaji kantor', d: '6101', k: '*', pay: { ...CASH, 2103: 'Belum dibayar' } },
  listrik: { label: 'Listrik, air, internet kantor', d: '6103', k: '*', pay: CASH },
};

export function build(type, { amount, pay, rate = 0, hpp = 0 }) {
  const t = TYPES[type], v = Math.round(amount * 100), tax = t.ppn ? Math.round(v * rate / 100) : 0, cost = t.hpp ? Math.round(hpp * 100) : 0;
  const line = (code, d, k) => ({ code: code === '*' ? pay : code, debit: d / 100, credit: k / 100, activity: t.activity || 'Operasi' });
  if (!(v > 0)) return [];
  return [
    line(t.d, t.d === '*' ? v + tax : v, 0),
    ...(tax && t.d !== '*' ? [line(t.ppn, tax, 0)] : []),
    line(t.k, 0, t.k === '*' ? v + tax : v),
    ...(tax && t.d === '*' ? [line(t.ppn, 0, tax)] : []),
    ...(cost > 0 ? [line('5101', cost, 0), line('1106', 0, cost)] : []),
  ];
}

/** Akun yang saldonya akan berlawanan dengan saldo normal setelah posting. */
export function warnings(lines, accounts) {
  return accounts.filter((a) => {
    const move = lines.filter((l) => String(l.account) === String(a.id)).reduce((t, l) => t + Number(l.debit || 0) - Number(l.credit || 0), 0);
    const after = Math.round((Number(a.saldo) + move) * 100) * (a.normal_balance === 'D' ? 1 : -1);
    return move !== 0 && after < 0;
  }).map((a) => a.name);
}
