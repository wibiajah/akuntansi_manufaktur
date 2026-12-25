import { requireUser } from '@/lib/auth';
import { reports } from '@/lib/ledger.mjs';
import { Export } from '@/lib/client';
import { getPeriod, PeriodTabs, rp } from '@/lib/ui';

type Row = [string, number?, boolean?];
function Statement({ title, rows }: { title: string; rows: Row[] }) {
  return <section><h2>{title}</h2><table><tbody>{rows.map(([label, v, total], i) =>
    <tr key={i} className={total ? 'total' : undefined}><td>{label}</td><td className="num">{v === undefined ? '' : rp(v)}</td></tr>)}</tbody></table></section>;
}

export default async function Page({ searchParams }: any) {
  await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const r = await reports(current);
  const list = (xs: any[], minus = false): Row[] => xs.map((x) => [x.name, minus ? -x.v : x.v]);
  const sum = (xs: any[]) => xs.reduce((t, x) => t + x.v, 0);
  const net = sum(r.sales), gross = net - sum(r.cogs), before = gross - sum(r.opex);
  // Ekuitas: saldo awal = total akhir dikurangi mutasi periode ini
  const capital = r.equity.find((x: any) => x.code === '3101')?.v ?? 0;
  return <>
    <h1>Laporan keuangan {current.name}</h1>
    <PeriodTabs periods={periods} current={current} path="/laporan" />
    <Export name={`laporan-${current.name}`} />
    <div className="reports">
    <Statement title="Laba rugi" rows={[...list(r.sales), ['Penjualan bersih', net, true], ...list(r.cogs, true), ['Laba kotor', gross, true],
      ...list(r.opex, true), ['Laba sebelum pajak', before, true], ...list(r.tax, true), ['Laba bersih', r.profit, true]]} />
    <Statement title="Neraca" rows={[...list(r.assets), ['Total aset', r.totalAssets, true], ...list(r.debts), ['Total liabilitas', r.totalDebts, true],
      ...list(r.equity), ['Total ekuitas', r.totalEquity, true], ['Total liabilitas dan ekuitas', r.totalRight, true]]} />
    <Statement title="Perubahan ekuitas" rows={[['Modal saham', capital], ['Laba ditahan sebelum periode ini', r.totalEquity - capital - r.profit],
      ['Laba bersih periode ini', r.profit], ['Total ekuitas akhir', r.totalEquity, true]]} />
    <Statement title="Arus kas" rows={[...list(r.flow), ['Saldo awal kas dan bank', r.cashStart], ['Saldo akhir kas dan bank', r.cashEnd, true]]} />
    </div>
  </>;
}
