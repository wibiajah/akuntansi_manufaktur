import { requireUser } from '@/lib/auth';
import { outstanding } from '@/lib/piutang.mjs';
import { getPeriod, rp, tgl } from '@/lib/ui';
import { Export } from '@/lib/client';

export default async function Page() {
  await requireUser();
  const { today } = await getPeriod();
  const sets = [['Piutang pelanggan', await outstanding('1103', 1)], ['Utang ke pemasok', await outstanding('2101', -1)]] as const;
  return <>
    <h1>Piutang dan utang</h1>
    <Export name={`piutang-utang-${today}`} />
    {sets.map(([title, rows]) => <section key={title}><h2>{title}</h2><div className="scroll"><table>
      <thead><tr><th>Nama</th><th>Nomor</th><th>Tanggal</th><th>Jatuh tempo</th><th className="num">Sisa (Rp)</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td>{r.party}</td><td>{r.number}</td><td>{r.date && tgl(r.date)}</td>
        <td>{r.due ? tgl(r.due) : '-'}{r.due && r.due < today && <span className="badge draft">Lewat tempo</span>}</td><td className="num">{rp(r.rest)}</td></tr>)}
        <tr className="total"><td colSpan={4}>Total</td><td className="num">{rp(rows.reduce((t, r) => t + Math.round(r.rest * 100), 0) / 100)}</td></tr></tbody>
    </table></div></section>)}
  </>;
}
