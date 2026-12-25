'use client';
export default function Error({ reset }: { reset: () => void }) {
  return <div className="card empty" role="alert"><p>Data gagal dimuat. Periksa koneksi lalu coba lagi.</p><button onClick={reset}>Coba lagi</button></div>;
}
