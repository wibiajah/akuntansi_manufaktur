'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { loadSample, startEmpty } from '@/app/actions';
import { Submit } from './client';

const all: [string, string, string][] = [
  ['/', 'Ringkasan', 'Posisi kas, laba bersih, dan total aset periode terpilih. Angka hanya berasal dari jurnal yang sudah diposting.'],
  ['/piutang', 'Piutang dan utang', 'Siapa yang belum membayar kamu, dan utang mana yang harus kamu bayar. Pembayaran menutup tagihan tertua lebih dulu.'],
  ['/akun', 'Daftar akun', 'Bagan akun adalah daftar pos pencatatan: aset, liabilitas, ekuitas, pendapatan, dan beban. Saldo normal menunjukkan sisi penambah saldo (debit atau kredit).'],
  ['/transaksi', 'Transaksi cepat', 'Cara termudah mencatat: pilih jenis transaksi, isi nilainya, lalu debit dan kredit disusun otomatis.'],
  ['/jurnal', 'Jurnal', 'Setiap transaksi dicatat di sini dengan total debit sama dengan kredit. Draf belum memengaruhi saldo. Jurnal yang sudah diposting tidak diubah, tetapi dikoreksi dengan jurnal balik. Alur pabrik: bahan baku, barang dalam proses, barang jadi, lalu harga pokok penjualan.'],
  ['/buku-besar', 'Buku besar', 'Riwayat mutasi per akun: saldo awal, debit, kredit, dan saldo berjalan. Pakai untuk menelusuri asal sebuah angka.'],
  ['/neraca-saldo', 'Neraca saldo', 'Daftar saldo semua akun untuk memeriksa total debit sama dengan kredit sebelum menyusun laporan. Seimbang belum tentu bebas salah akun.'],
  ['/produksi', 'Stok dan produksi', 'Nilai persediaan yang masuk dan keluar, serta harga pokok barang yang selesai diproduksi.'],
  ['/laporan', 'Laporan keuangan', 'Laba rugi (kinerja), neraca (posisi keuangan), perubahan ekuitas, dan arus kas, dihitung otomatis dari jurnal.'],
  ['/periode', 'Periode', 'Tutup periode setelah semua transaksi dicek. Periode yang sudah ditutup tidak bisa dibuka lagi.'],
];

export function Guide({ admin, write }: { admin: boolean; write: boolean }) {
  const steps = all.filter((s) => write || s[0] !== '/transaksi');
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const [ask, setAsk] = useState(false);
  const [step, setStep] = useState(-1);
  const [word, setWord] = useState('');

  useEffect(() => {
    if (params.get('masuk')) setAsk(true);
    if (params.get('tur')) go(0);
    if (params.get('contoh')) setAsk(false);
  }, [params]);

  function go(i: number) {
    setAsk(false); setStep(i);
    if (i >= 0) router.push(steps[i][0]);
  }
  const help = steps.find((s) => (s[0] === '/' ? path === '/' : path.startsWith(s[0])));

  return <>
    {help && <details className="help" key={path}><summary>Apa fungsi halaman ini?</summary><p>{help[2]}</p>
      <button type="button" className="plain" onClick={() => go(0)}>Mulai tur panduan</button></details>}
    {ask && <div className="overlay"><div className="dialog" role="dialog" aria-modal="true" aria-labelledby="pilih">
      <h2 id="pilih">Mau mulai dari mana?</h2>
      <button type="button" onClick={() => go(0)}>Lanjut dengan data yang ada</button>
      {admin && <form action={loadSample}>
        <p><b>Isi data contoh.</b> Untung Rp400.000, ada utang dan piutang. Jurnal yang sekarang diganti untuk semua pengguna, dan data lama dicadangkan di database.</p>
        <Submit>Isi data contoh</Submit>
      </form>}
      {admin && <form action={startEmpty}>
        <p><b>Mulai dengan data kosong.</b> Semua jurnal dihapus untuk semua pengguna. Daftar akun tetap ada, dan data lama dicadangkan di database.</p>
        <label>Ketik KOSONGKAN untuk konfirmasi<input name="confirm" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" /></label>
        {word === 'KOSONGKAN' && <Submit className="danger">Buat data kosong</Submit>}
      </form>}
    </div></div>}
    {step >= 0 && <div className="tour" role="dialog" aria-label="Tur panduan">
      <small>Langkah {step + 1} dari {steps.length}</small>
      <h2>{steps[step][1]}</h2><p>{steps[step][2]}</p>
      <div className="actions">
        <button type="button" className="plain" onClick={() => setStep(-1)}>Lewati</button>
        {step > 0 && <button type="button" className="plain" onClick={() => go(step - 1)}>Kembali</button>}
        <button type="button" onClick={() => (step === steps.length - 1 ? setStep(-1) : go(step + 1))}>{step === steps.length - 1 ? 'Selesai' : 'Lanjut'}</button>
      </div>
    </div>}
  </>;
}
