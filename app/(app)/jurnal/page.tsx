import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { getPeriod, Notice, PeriodTabs, rp, tgl } from '@/lib/ui';
import { Submit } from '@/lib/client';
import { postDraft, removeDraft, reverse } from '../../actions';

export default async function Page({ searchParams }: any) {
  const user = await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const rows = await q(`SELECT j.id, j.number, j.date, j.description, j.type, j.status, l.id line, l.debit, l.credit, a.code, a.name,
      EXISTS(SELECT 1 FROM journals r WHERE r.reversal_of_id=j.id) reversed
    FROM journals j JOIN journal_lines l ON l.journal_id=j.id JOIN accounts a ON a.id=l.account_id
    WHERE j.period_id=$1 ORDER BY j.date DESC, j.id DESC, l.id`, [current.id]);
  const grouped = new Map<number, any[]>(); // urutan mengikuti query
  for (const r of rows) grouped.set(r.id, [...(grouped.get(r.id) ?? []), r]);
  const list = [...grouped.values()];
  const write = user.role !== 'pimpinan';
  return <>
    <h1>Jurnal</h1>
    <Notice error={sp.error} ok={sp.ok} />
    <PeriodTabs periods={periods} current={current} path="/jurnal" />
    {write && <p><Link className="button" href="/jurnal/baru">Buat jurnal</Link></p>}
    {!list.length && <p className="card empty">Belum ada jurnal di periode ini.</p>}
    {list.length > 0 && <div className="scroll"><table>
      <thead><tr><th>Tanggal</th><th>Nomor</th><th>Akun</th><th className="num">Debit</th><th className="num">Kredit</th></tr></thead>
      {list.map((lines) => { const j = lines[0]; return <tbody key={j.id}>
        {lines.map((l, i) => <tr key={l.line}>
          <td>{i === 0 && tgl(j.date)}</td>
          <td>{i === 0 && <><b>{j.number}</b> {j.status === 'draft' && '(draf)'}<br />{j.description}
            {write && current.status === 'open' && <div className="actions">
              {j.status === 'draft' && <>
                <form action={postDraft}><input type="hidden" name="id" value={j.id} /><Submit>Posting</Submit></form>
                <form action={removeDraft}><input type="hidden" name="id" value={j.id} /><Submit className="plain" confirm="Hapus draf ini? Tidak bisa dikembalikan.">Hapus draf</Submit></form></>}
              {j.status === 'posted' && !j.reversed && !['balik', 'penutup'].includes(j.type) &&
                <form action={reverse}><input type="hidden" name="id" value={j.id} /><Submit className="plain" confirm="Buat jurnal balik untuk transaksi ini?">Balik jurnal</Submit></form>}
            </div>}</>}</td>
          <td>{l.code} {l.name}</td>
          <td className="num">{Number(l.debit) ? rp(Number(l.debit)) : ''}</td>
          <td className="num">{Number(l.credit) ? rp(Number(l.credit)) : ''}</td>
        </tr>)}
      </tbody>; })}
    </table></div>}
  </>;
}
