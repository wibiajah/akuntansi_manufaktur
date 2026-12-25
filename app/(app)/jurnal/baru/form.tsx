'use client';
import { useActionState, useRef, useState, startTransition } from 'react';
import { warnings } from '@/lib/transaksi.mjs';
import { saveJournal } from '../../../actions';

type Line = { key: number; account: string; debit: string; credit: string; activity: string; side?: string };
let n = 0;
const blank = (account = '', side?: string): Line => ({ key: ++n, account, debit: '', credit: '', activity: 'Operasi', side });

export default function Form({ accounts, templates, today }: any) {
  const [lines, setLines] = useState<Line[]>(() => [blank(), blank()]);
  const request = useRef('');
  const [state, action, pending] = useActionState(saveJournal, { error: '' });
  const set = (i: number, patch: Partial<Line>) => setLines(lines.map((l, x) => (x === i ? { ...l, ...patch } : l)));
  const total = (f: 'debit' | 'credit') => lines.reduce((t, l) => t + Math.round(Number(l[f] || 0) * 100), 0);
  const d = total('debit'), k = total('credit');
  const isCash = (id: string) => accounts.find((a: any) => String(a.id) === id)?.is_cash;

  return <form onSubmit={(e) => { // tanpa reset otomatis, isian tetap ada bila ditolak
    e.preventDefault();
    const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    const odd = data.get('intent') === 'post' ? warnings(lines, accounts) : [];
    if (odd.length && !window.confirm(`Saldo ${odd.join(', ')} akan menjadi minus. Tetap posting?`)) return;
    data.set('request', request.current ||= crypto.randomUUID());
    startTransition(() => action(data));
  }}>
    {state.error && <p className="notice bad" role="alert">{state.error}</p>}
    <div className="row">
      <label>Tanggal<input type="date" name="date" defaultValue={today} required /></label>
      <label>Keterangan<input name="description" size={32} required /></label>
      <label>Template transaksi<select defaultValue="" onChange={(e) => {
        const t = templates.find((x: any) => String(x.id) === e.target.value);
        if (t) setLines(t.lines.map((l: any) => blank(String(l.account), l.side)));
      }}><option value="">Tanpa template</option>{templates.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    </div>
    <div className="scroll"><table>
      <thead><tr><th>Akun</th><th>Debit (Rp)</th><th>Kredit (Rp)</th><th>Arus kas</th><th /></tr></thead>
      <tbody>{lines.map((l, i) => <tr key={l.key}>
        <td><select name="account" aria-label="Akun" value={l.account} onChange={(e) => set(i, { account: e.target.value })}>
          <option value="">Pilih akun</option>{accounts.map((a: any) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</select></td>
        {(['debit', 'credit'] as const).map((f) => <td key={f}><input name={f} aria-label={f === 'debit' ? 'Debit' : 'Kredit'} type="number" min="0" step="0.01" size={10}
          placeholder={l.side === (f === 'debit' ? 'D' : 'K') ? 'isi di sini' : ''} value={l[f]} onChange={(e) => set(i, { [f]: e.target.value })} /></td>)}
        <td><select name="activity" aria-label="Aktivitas arus kas" value={l.activity} onChange={(e) => set(i, { activity: e.target.value })}
          style={{ visibility: isCash(l.account) ? 'visible' : 'hidden' }}><option>Operasi</option><option>Investasi</option><option>Pendanaan</option></select></td>
        <td><button type="button" className="plain" disabled={lines.length <= 2} onClick={() => setLines(lines.filter((_, x) => x !== i))}>Hapus</button></td>
      </tr>)}
        <tr className="total"><td>{d === k ? (d ? 'Seimbang' : 'Total') : `Selisih ${Math.abs(d - k) / 100}`}</td>
          <td>{(d / 100).toLocaleString('id-ID')}</td><td>{(k / 100).toLocaleString('id-ID')}</td><td /><td /></tr>
      </tbody>
    </table></div>
    <p className="row">
      <button type="button" className="plain" onClick={() => setLines([...lines, blank()])}>Tambah baris</button>
      <button name="intent" value="draft" className="plain" disabled={pending}>Simpan draf</button>
      <button name="intent" value="post" disabled={pending || d !== k || !d}>Posting jurnal</button>
    </p>
  </form>;
}
