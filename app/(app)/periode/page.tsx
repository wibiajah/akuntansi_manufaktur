import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { Notice, tgl } from '@/lib/ui';
import { Submit } from '@/lib/client';
import { closePeriod, resetDemo } from '../../actions';

export default async function Page({ searchParams }: any) {
  const user = await requireUser();
  const sp = await searchParams;
  const rows = await q('SELECT * FROM periods ORDER BY start_date');
  // upah operator dan biaya pabrik yang belum dipindahkan ke barang dalam proses
  const left = await q(`SELECT p.id, sum(l.debit-l.credit) v FROM periods p JOIN journals j ON j.date <= p.end_date AND j.status='posted' 
    JOIN journal_lines l ON l.journal_id=j.id JOIN accounts a ON a.id=l.account_id
    WHERE p.status='open' AND a.code IN ('5102','5103') GROUP BY p.id HAVING sum(l.debit-l.credit) <> 0`);
  const warn = (id: number) => left.find((x) => x.id === id);
  return <>
    <h1>Periode</h1>
    <Notice error={sp.error} ok={sp.ok} />
    <div className="scroll"><table><thead><tr><th>Periode</th><th>Rentang</th><th>Status</th></tr></thead>
      <tbody>{rows.map((p) => <tr key={p.id}><td>{p.name}</td><td>{tgl(p.start_date)} sampai {tgl(p.end_date)}</td>
        <td>{p.status === 'open' ? 'Terbuka' : 'Ditutup'}
          {user.role === 'admin' && p.status === 'open' && <details><summary>Tutup periode</summary>
            <p>Setelah ditutup, periode ini tidak bisa dibuka lagi.</p>
            {warn(p.id) && <p className="notice bad" role="alert">Upah operator atau biaya pabrik sebesar Rp{Number(warn(p.id)!.v).toLocaleString('id-ID')} belum dimasukkan ke produksi. Kalau ditutup sekarang, jumlah itu langsung menjadi beban. Perbaiki lewat Transaksi cepat.</p>}
            <form action={closePeriod}><input type="hidden" name="id" value={p.id} /><Submit confirm={`${warn(p.id) ? 'Biaya pabrik belum dialokasikan. ' : ''}${p.name} tidak bisa dibuka lagi. Tutup sekarang?`}>Ya, tutup {p.name}</Submit></form></details>}
        </td></tr>)}</tbody></table></div>
    {user.role === 'admin' && process.env.DEMO_MODE === 'true' && <><h2>Data demo</h2>
      <details><summary>Kembalikan data demo</summary><p>Semua jurnal dan akun yang ditambahkan akan hilang.</p>
        <form action={resetDemo}><button>Ya, kembalikan</button></form></details></>}
  </>;
}
