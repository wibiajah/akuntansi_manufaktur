import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { getPeriod, rp, tgl } from '@/lib/ui';

export default async function Page({ searchParams }: any) {
  await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const accounts = await q('SELECT * FROM accounts ORDER BY code');
  const a = accounts.find((x) => x.code === sp.akun); // kosong = semua akun
  const valid = (d: any) => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
  const dari = valid(sp.dari) ? sp.dari : current.start_date, sampai = valid(sp.sampai) ? sp.sampai : current.end_date;
  const opens = await q(`SELECT l.account_id id, sum(l.debit-l.credit) v FROM journal_lines l JOIN journals j ON j.id=l.journal_id
    WHERE j.status='posted' AND j.date < $1 GROUP BY l.account_id`, [dari]);
  const rows = await q(`SELECT l.id, l.account_id, j.date, j.number, j.description, l.debit, l.credit FROM journal_lines l JOIN journals j ON j.id=l.journal_id
    WHERE j.status='posted' AND j.date BETWEEN $1 AND $2 ORDER BY j.date, j.id, l.id`, [dari, sampai]);
  const books = (a ? [a] : accounts).map((x) => ({
    ...x,
    open: Math.round(Number(opens.find((o) => o.id === x.id)?.v ?? 0) * 100) * (x.normal_balance === 'D' ? 1 : -1),
    rows: rows.filter((r) => r.account_id === x.id),
  })).filter((x) => a || x.open || x.rows.length);
  return <>
    <h1>Buku besar {a ? `${a.code} ${a.name}` : 'semua akun'}</h1>
    <form className="row" key={`${a?.code}${dari}${sampai}`}>
      <input type="hidden" name="periode" value={current.id} />
      <label>Akun<select name="akun" defaultValue={a?.code ?? ''}><option value="">Semua akun</option>{accounts.map((x) => <option key={x.id} value={x.code}>{x.code} {x.name}</option>)}</select></label>
      <label>Dari<input type="date" name="dari" defaultValue={dari} min={periods[0].start_date} /></label>
      <label>Sampai<input type="date" name="sampai" defaultValue={sampai} /></label>
      <button>Tampilkan</button>
    </form>
    {!books.length && <p className="card empty">Belum ada saldo atau transaksi pada rentang tanggal ini.</p>}
    {books.map((b) => {
      let saldo = b.open;
      return <section key={b.id}>
        {!a && <h2>{b.code} {b.name}</h2>}
        <div className="scroll"><table>
          <thead><tr><th>Tanggal</th><th>Nomor</th><th>Keterangan</th><th className="num">Debit</th><th className="num">Kredit</th><th className="num">Saldo</th></tr></thead>
          <tbody>
            <tr><td colSpan={5}>Saldo awal</td><td className="num">{rp(saldo / 100)}</td></tr>
            {b.rows.map((r) => { saldo += Math.round((Number(r.debit) - Number(r.credit)) * 100) * (b.normal_balance === 'D' ? 1 : -1); return <tr key={r.id}>
              <td>{tgl(r.date)}</td><td>{r.number}</td><td>{r.description}</td>
              <td className="num">{rp(Number(r.debit))}</td><td className="num">{rp(Number(r.credit))}</td><td className="num">{rp(saldo / 100)}</td></tr>; })}
            <tr className="total"><td colSpan={5}>Saldo akhir</td><td className="num">{rp(saldo / 100)}</td></tr>
          </tbody>
        </table></div>
      </section>;
    })}
  </>;
}
