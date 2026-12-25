import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { getPeriod, rp, tgl } from '@/lib/ui';

export default async function Page({ searchParams }: any) {
  await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const accounts = await q('SELECT * FROM accounts ORDER BY code');
  const a = accounts.find((x) => x.code === sp.akun) ?? accounts[0];
  const dari = sp.dari || current.start_date, sampai = sp.sampai || current.end_date;
  const sign = a.normal_balance === 'D' ? 1 : -1;
  const [open] = await q(`SELECT coalesce(sum(l.debit-l.credit),0) v FROM journal_lines l JOIN journals j ON j.id=l.journal_id
    WHERE l.account_id=$1 AND j.status='posted' AND j.date < $2`, [a.id, dari]);
  const rows = await q(`SELECT l.id, j.date, j.number, j.description, l.debit, l.credit FROM journal_lines l JOIN journals j ON j.id=l.journal_id
    WHERE l.account_id=$1 AND j.status='posted' AND j.date BETWEEN $2 AND $3 ORDER BY j.date, j.id, l.id`, [a.id, dari, sampai]);
  let saldo = Math.round(Number(open.v) * 100) * sign;
  return <>
    <h1>Buku besar {a.code} {a.name}</h1>
    <form className="row" key={`${a.code}${dari}${sampai}`}>
      <input type="hidden" name="periode" value={current.id} />
      <label>Akun<select name="akun" defaultValue={a.code}>{accounts.map((x) => <option key={x.id} value={x.code}>{x.code} {x.name}</option>)}</select></label>
      <label>Dari<input type="date" name="dari" defaultValue={dari} min={periods[0].start_date} /></label>
      <label>Sampai<input type="date" name="sampai" defaultValue={sampai} /></label>
      <button>Tampilkan</button>
    </form>
    <div className="scroll"><table>
      <thead><tr><th>Tanggal</th><th>Nomor</th><th>Keterangan</th><th className="num">Debit</th><th className="num">Kredit</th><th className="num">Saldo</th></tr></thead>
      <tbody>
        <tr><td colSpan={5}>Saldo awal</td><td className="num">{rp(saldo / 100)}</td></tr>
        {rows.map((r) => { saldo += Math.round((Number(r.debit) - Number(r.credit)) * 100) * sign; return <tr key={r.id}>
          <td>{tgl(r.date)}</td><td>{r.number}</td><td>{r.description}</td>
          <td className="num">{rp(Number(r.debit))}</td><td className="num">{rp(Number(r.credit))}</td><td className="num">{rp(saldo / 100)}</td></tr>; })}
        <tr className="total"><td colSpan={5}>Saldo akhir</td><td className="num">{rp(saldo / 100)}</td></tr>
      </tbody>
    </table></div>
  </>;
}
