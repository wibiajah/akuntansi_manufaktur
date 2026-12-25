import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { Notice } from '@/lib/ui';
import { Submit } from '@/lib/client';
import { addAccount, toggleAccount } from '../../actions';

export default async function Page({ searchParams }: any) {
  const user = await requireUser();
  const sp = await searchParams;
  const rows = await q('SELECT * FROM accounts ORDER BY code');
  const categories = [...new Set(rows.map((r) => r.category))];
  const admin = user.role === 'admin';
  return <>
    <h1>Daftar akun</h1>
    <Notice error={sp.error} ok={sp.ok} />
    {admin && <form action={addAccount} className="row">
      <label>Kode<input name="code" required pattern="\d{4}" size={6} /></label>
      <label>Nama<input name="name" required /></label>
      <label>Kelompok<select name="category">{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label>Saldo normal<select name="normal"><option value="D">Debit</option><option value="K">Kredit</option></select></label>
      <label>Akun kas atau bank<input type="checkbox" name="cash" /></label>
      <Submit>Tambah akun</Submit>
    </form>}
    <div className="scroll"><table>
      <thead><tr><th>Kode</th><th>Nama</th><th>Kelompok</th><th>Saldo normal</th><th>Status</th></tr></thead>
      <tbody>{rows.map((a) => <tr key={a.id}>
        <td>{a.code}</td><td>{a.name}</td><td>{a.category}</td><td>{a.normal_balance === 'D' ? 'Debit' : 'Kredit'}</td>
        <td>{admin
          ? <form action={toggleAccount} className="actions"><input type="hidden" name="id" value={a.id} />{a.is_active ? 'Aktif' : 'Nonaktif'}<Submit className="plain" confirm={a.is_active ? `Nonaktifkan akun ${a.name}?` : undefined}>{a.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Submit></form>
          : a.is_active ? 'Aktif' : 'Nonaktif'}</td>
      </tr>)}</tbody>
    </table></div>
  </>;
}
