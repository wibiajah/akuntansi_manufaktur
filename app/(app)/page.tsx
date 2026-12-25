import Link from 'next/link';
import { q } from '@/lib/db.mjs';
import { requireUser } from '@/lib/auth';
import { reports } from '@/lib/ledger.mjs';
import { getPeriod, Notice, PeriodTabs, rp, tgl } from '@/lib/ui';

export default async function Page({ searchParams }: any) {
  const user = await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const r = await reports(current);
  const recent = await q('SELECT id, number, date, description, status FROM journals WHERE period_id=$1 ORDER BY date DESC, id DESC LIMIT 5', [current.id]);
  return <>
    <h1>Ringkasan {current.name}</h1>
    <Notice error={sp.error} />
    <PeriodTabs periods={periods} current={current} path="/" />
    <div className="figures">
      {([['Kas dan bank', r.cashEnd], ['Laba bersih periode ini', r.profit], ['Total aset', r.totalAssets]] as const).map(([label, v]) =>
        <div className="card" key={label}><span>{label}</span><b>Rp{rp(v)}</b></div>)}
    </div>
    <h2>Jurnal terbaru</h2>
    {user.role !== 'pimpinan' && <p><Link className="button" href="/jurnal/baru">Buat jurnal</Link></p>}
    {recent.length ? <div className="scroll"><table>
      <thead><tr><th>Tanggal</th><th>Nomor</th><th>Keterangan</th><th>Status</th></tr></thead>
      <tbody>{recent.map((j) => <tr key={j.id}><td>{tgl(j.date)}</td><td>{j.number}</td><td>{j.description}</td><td>{j.status === 'draft' ? 'Draf' : 'Diposting'}</td></tr>)}</tbody>
    </table></div> : <p className="card empty">Belum ada jurnal di periode ini.</p>}
  </>;
}
