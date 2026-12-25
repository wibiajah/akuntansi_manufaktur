import { requireUser } from '@/lib/auth';
import { balances, cents } from '@/lib/ledger.mjs';
import { getPeriod, PeriodTabs, rp } from '@/lib/ui';

export default async function Page({ searchParams }: any) {
  await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const rows = (await balances({ to: current.end_date }))
    .map((r) => ({ ...r, net: cents(r.debit) - cents(r.credit) })).filter((r) => r.net);
  const d = rows.reduce((t, r) => t + Math.max(r.net, 0), 0), k = rows.reduce((t, r) => t + Math.max(-r.net, 0), 0);
  return <>
    <h1>Neraca saldo {current.name}</h1>
    <PeriodTabs periods={periods} current={current} path="/neraca-saldo" />
    <div className="scroll"><table>
      <thead><tr><th>Kode</th><th>Akun</th><th className="num">Debit</th><th className="num">Kredit</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.id}><td>{r.code}</td><td>{r.name}</td>
        <td className="num">{r.net > 0 ? rp(r.net / 100) : ''}</td><td className="num">{r.net < 0 ? rp(-r.net / 100) : ''}</td></tr>)}
        <tr className="total"><td colSpan={2}>{d === k ? 'Total (seimbang)' : 'Total (tidak seimbang)'}</td><td className="num">{rp(d / 100)}</td><td className="num">{rp(k / 100)}</td></tr>
      </tbody>
    </table></div>
  </>;
}
