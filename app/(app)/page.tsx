import { requireUser } from '@/lib/auth';
import { reports } from '@/lib/ledger.mjs';
import { getPeriod, Notice, PeriodTabs, rp } from '@/lib/ui';

export default async function Page({ searchParams }: any) {
  await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const r = await reports(current);
  return <>
    <h1>Ringkasan {current.name}</h1>
    <Notice error={sp.error} />
    <PeriodTabs periods={periods} current={current} path="/" />
    <div className="figures">
      <div><span>Kas dan bank</span><b>Rp{rp(r.cashEnd)}</b></div>
      <div><span>Laba bersih periode ini</span><b>Rp{rp(r.profit)}</b></div>
      <div><span>Total aset</span><b>Rp{rp(r.totalAssets)}</b></div>
    </div>
  </>;
}
