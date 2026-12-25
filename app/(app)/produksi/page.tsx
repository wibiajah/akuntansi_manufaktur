import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { getPeriod, PeriodTabs, rp } from '@/lib/ui';
import { Export } from '@/lib/client';

export default async function Page({ searchParams }: any) {
  await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const stock = await q(`SELECT a.code, a.name,
      coalesce(sum(l.debit-l.credit) FILTER (WHERE j.date < $1),0) awal,
      coalesce(sum(l.debit) FILTER (WHERE j.date >= $1),0) masuk,
      coalesce(sum(l.credit) FILTER (WHERE j.date >= $1),0) keluar
    FROM accounts a LEFT JOIN (journal_lines l JOIN journals j ON j.id=l.journal_id AND j.status='posted' AND j.date <= $2) ON l.account_id=a.id
    WHERE a.is_inventory GROUP BY a.id ORDER BY a.code`, [current.start_date, current.end_date]);
  // biaya yang masuk/keluar produksi dibaca dari jurnal yang menyentuh akun barang dalam proses (1105)
  const flow = await q(`SELECT a.code, sum(l.debit-l.credit) v FROM journal_lines l JOIN journals j ON j.id=l.journal_id JOIN accounts a ON a.id=l.account_id
    WHERE j.status='posted' AND j.date BETWEEN $1 AND $2 AND EXISTS(SELECT 1 FROM journal_lines x JOIN accounts b ON b.id=x.account_id WHERE x.journal_id=j.id AND b.code='1105')
    GROUP BY a.code`, [current.start_date, current.end_date]);
  const of = (code: string) => Number(flow.find((f) => f.code === code)?.v ?? 0);
  const wip = stock.find((s) => s.code === '1105');
  const awal = Number(wip?.awal ?? 0), akhir = awal + Number(wip?.masuk ?? 0) - Number(wip?.keluar ?? 0);
  const cost: [string, number][] = [['Bahan baku dipakai', -of('1104')], ['Tenaga kerja langsung', -of('5102')], ['Overhead pabrik', -of('5103')],
    ['Biaya lain (jurnal manual)', -flow.filter((f) => !['1104', '5102', '5103', '1105', '1106'].includes(f.code)).reduce((t, f) => t + Number(f.v), 0)]];
  const total = cost.reduce((t, c) => t + c[1], 0);
  return <>
    <h1>Stok dan harga pokok produksi</h1>
    <PeriodTabs periods={periods} current={current} path="/produksi" />
    <Export name={`produksi-${current.name}`} />
    <section><h2>Kartu persediaan (nilai rupiah)</h2><div className="scroll"><table>
      <thead><tr><th>Persediaan</th><th className="num">Saldo awal</th><th className="num">Masuk</th><th className="num">Keluar</th><th className="num">Saldo akhir</th></tr></thead>
      <tbody>{stock.map((s) => <tr key={s.code}><td>{s.name}</td><td className="num">{rp(Number(s.awal))}</td><td className="num">{rp(Number(s.masuk))}</td><td className="num">{rp(Number(s.keluar))}</td>
        <td className="num">{rp(Number(s.awal) + Number(s.masuk) - Number(s.keluar))}</td></tr>)}</tbody></table></div></section>
    <section><h2>Harga pokok produksi</h2><div className="scroll"><table><tbody>
      {cost.map(([label, v]) => <tr key={label}><td>{label}</td><td className="num">{rp(v)}</td></tr>)}
      <tr className="total"><td>Total biaya masuk produksi</td><td className="num">{rp(total)}</td></tr>
      <tr><td>Barang dalam proses awal</td><td className="num">{rp(awal)}</td></tr>
      <tr><td>Barang dalam proses akhir</td><td className="num">{rp(-akhir)}</td></tr>
      <tr className="total"><td>Harga pokok produksi</td><td className="num">{rp(awal + total - akhir)}</td></tr>
    </tbody></table></div></section>
  </>;
}
