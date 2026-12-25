import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { Notice, tgl } from '@/lib/ui';
import { closePeriod, resetDemo } from '../../actions';

export default async function Page({ searchParams }: any) {
  const user = await requireUser();
  const sp = await searchParams;
  const rows = await q('SELECT * FROM periods ORDER BY start_date');
  return <>
    <h1>Periode</h1>
    <Notice error={sp.error} ok={sp.ok} />
    <div className="scroll"><table><thead><tr><th>Periode</th><th>Rentang</th><th>Status</th></tr></thead>
      <tbody>{rows.map((p) => <tr key={p.id}><td>{p.name}</td><td>{tgl(p.start_date)} sampai {tgl(p.end_date)}</td>
        <td>{p.status === 'open' ? 'Terbuka' : 'Ditutup'}
          {user.role === 'admin' && p.status === 'open' && <details><summary>Tutup periode</summary>
            <p>Setelah ditutup, periode ini tidak bisa dibuka lagi.</p>
            <form action={closePeriod}><input type="hidden" name="id" value={p.id} /><button>Ya, tutup {p.name}</button></form></details>}
        </td></tr>)}</tbody></table></div>
    {user.role === 'admin' && process.env.DEMO_MODE === 'true' && <><h2>Data demo</h2>
      <details><summary>Kembalikan data demo</summary><p>Semua jurnal dan akun yang ditambahkan akan hilang.</p>
        <form action={resetDemo}><button>Ya, kembalikan</button></form></details></>}
  </>;
}
