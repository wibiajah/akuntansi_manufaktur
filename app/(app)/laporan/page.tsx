import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { reports } from '@/lib/ledger.mjs';
import { getPeriod, PeriodTabs, rp, tgl } from '@/lib/ui';
import { Export, Submit } from '@/lib/client';
import { saveNote } from '../../actions';

type Row = [string, number, boolean?];
const sum = (xs: any[]) => xs.reduce((t, x) => t + Math.round(x.v * 100), 0) / 100;

function statements(r: any): [string, Row[]][] {
  const list = (xs: any[], minus = false): Row[] => xs.map((x) => [x.name, minus ? -x.v : x.v]);
  const net = sum(r.sales), gross = net - sum(r.cogs), before = gross - sum(r.opex);
  const capital = r.equity.find((x: any) => x.code === '3101')?.v ?? 0;
  const other = sum(r.equity.filter((x: any) => !['3101', '3201', '3301', ''].includes(x.code)));
  return [
    ['Laba rugi', [...list(r.sales), ['Penjualan bersih', net, true], ...list(r.cogs, true), ['Laba kotor', gross, true], ...list(r.opex, true), ['Laba sebelum pajak', before, true], ...list(r.tax, true), ['Laba bersih', r.profit, true]]],
    ['Posisi keuangan (neraca)', [...list(r.assets), ['Total aset', r.totalAssets, true], ...list(r.debts), ['Total liabilitas', r.totalDebts, true], ...list(r.equity), ['Total ekuitas', r.totalEquity, true], ['Total liabilitas dan ekuitas', r.totalRight, true]]],
    ['Perubahan ekuitas', [['Modal saham', capital], ['Laba ditahan sebelum periode ini', r.totalEquity - capital - other - r.profit], ['Akun ekuitas lain', other], ['Laba bersih periode ini', r.profit], ['Total ekuitas akhir', r.totalEquity, true]]],
    ['Arus kas', [...list(r.flow), ['Saldo awal kas dan bank', r.cashStart], ['Saldo akhir kas dan bank', r.cashEnd, true]]],
  ];
}

// gabungkan baris kedua periode; akun yang hanya ada di periode lalu tetap muncul di tempatnya
function merge(now: Row[], before: Row[]) {
  const out = [...now];
  before.forEach((row, i) => {
    if (out.some((x) => x[0] === row[0])) return;
    const next = before.slice(i + 1).find((b) => out.some((x) => x[0] === b[0]));
    out.splice(next ? out.findIndex((x) => x[0] === next[0]) : out.length, 0, [row[0], 0, row[2]]);
  });
  return out;
}

export default async function Page({ searchParams }: any) {
  const user = await requireUser();
  const sp = await searchParams;
  const { periods, current } = await getPeriod(sp.periode);
  const prev = periods[periods.findIndex((p) => p.id === current.id) - 1];
  const now = statements(await reports(current));
  const old = prev ? statements(await reports(prev)) : null;
  const [note] = await q('SELECT body FROM notes WHERE id=1');
  return <>
    <h1>Laporan keuangan {current.name}</h1>
    <PeriodTabs periods={periods} current={current} path="/laporan" />
    <Export name={`laporan-${current.name}`} />
    <div className="reports">{now.map(([title, rows], n) => <section key={title}><h2>{title}</h2><div className="scroll"><table>
      <thead><tr><th>Pos</th><th className="num">{current.name}</th>{old && <th className="num">{prev.name}</th>}</tr></thead>
      <tbody>{(old ? merge(rows, old[n][1]) : rows).map(([label, , total]) => <tr key={label} className={total ? 'total' : undefined}><td>{label}</td>
        <td className="num">{rp(rows.find((x) => x[0] === label)?.[1] ?? 0)}</td>{old && <td className="num">{rp(old[n][1].find((x) => x[0] === label)?.[1] ?? 0)}</td>}</tr>)}</tbody>
    </table></div></section>)}</div>
    <section className="card"><h2>Catatan atas laporan keuangan</h2>
      <p>Periode pelaporan: {tgl(current.start_date)} sampai {tgl(current.end_date)}, disajikan dalam rupiah.</p>
      <p>Dasar penyusunan: pencatatan berpasangan berbasis akrual dengan harga perolehan. Laporan dihitung dari jurnal yang sudah diposting.</p>
      <p>Rincian pos laporan posisi keuangan dan laba rugi tercantum pada tabel di atas.{!prev && ' Belum ada periode sebelumnya sebagai pembanding.'}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{note?.body || 'Informasi usaha, kebijakan akuntansi, dan penjelasan pos belum diisi.'}</p>
      {user.role === 'admin' && <details className="noprint"><summary>Ubah catatan usaha</summary>
        <form action={saveNote}><label>Profil usaha, kebijakan persediaan dan penyusutan, dan penjelasan lain
          <textarea name="body" rows={8} maxLength={5000} defaultValue={note?.body ?? 'Nama dan bidang usaha:\nStandar yang diacu:\nKebijakan persediaan:\nKebijakan aset tetap dan penyusutan:\nPerpajakan (status PKP):\nPenjelasan pos penting:'} /></label>
          <Submit>Simpan catatan</Submit></form></details>}
    </section>
  </>;
}
