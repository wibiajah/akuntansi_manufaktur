'use client';
import { useActionState, useRef, useState, startTransition } from 'react';
import { saveJournal } from '../../actions';
import { TYPES, build, warnings } from '@/lib/transaksi.mjs';

export default function Form({ accounts, today, parties }: any) {
  const [type, setType] = useState<keyof typeof TYPES>('beli');
  const [amount, setAmount] = useState(''), [hpp, setHpp] = useState(''), [rate, setRate] = useState('11'), [pay, setPay] = useState('1102');
  const request = useRef('');
  const [state, action, pending] = useActionState(saveJournal, { error: '' });
  const t: any = TYPES[type];
  const method = t.pay ? (t.pay[pay] ? pay : '1102') : '';
  const lines = build(type, { amount: Number(amount), pay: method, rate: Number(rate), hpp: Number(hpp) })
    .map((l: any) => ({ ...l, acc: accounts.find((a: any) => a.code === l.code) }));

  const credit = lines.some((l: any) => ['1103', '2101'].includes(l.code));

  return <form onSubmit={(e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const odd = warnings(lines.map((l: any) => ({ ...l, account: l.acc?.id })), accounts);
    if (odd.length && !window.confirm(`Saldo ${odd.join(', ')} akan menjadi minus. Tetap posting?`)) return;
    data.set('request', request.current ||= crypto.randomUUID());
    startTransition(() => action(data));
  }}>
    {state.error && <p className="notice bad" role="alert">{state.error}</p>}
    <div className="row card">
      <label>Jenis transaksi<select value={type} onChange={(e) => setType(e.target.value as any)}>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
      <label>Tanggal<input type="date" name="date" defaultValue={today} required /></label>
      <label>{t.ppn ? 'Nilai sebelum PPN (Rp)' : 'Nilai (Rp)'}<input type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required /></label>
      {t.pay && <label>Cara bayar<select value={method} onChange={(e) => setPay(e.target.value)}>{Object.entries(t.pay).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}</select></label>}
      {t.ppn && <label>PPN (%)<input type="number" min="0" max="100" value={rate} onChange={(e) => setRate(e.target.value)} /></label>}
      {t.hpp && <label>Harga pokok barang yang dijual (Rp)<input type="number" min="1" step="0.01" value={hpp} onChange={(e) => setHpp(e.target.value)} required /></label>}
      {credit && <label>Nama pelanggan atau pemasok<input name="party" list="parties" maxLength={100} required /><datalist id="parties">{parties.map((p: string) => <option key={p} value={p} />)}</datalist></label>}
      {credit && (type === 'jual' || type === 'beli') && <label>Jatuh tempo<input type="date" name="due" required /></label>}
      <label>Keterangan<input name="description" key={type} defaultValue={t.label} required /></label>
    </div>
    <input type="hidden" name="intent" value="post" />
    <h2>Jurnal yang akan dibuat</h2>
    <div className="scroll"><table><thead><tr><th>Akun</th><th className="num">Debit</th><th className="num">Kredit</th></tr></thead>
      <tbody>{lines.map((l: any, i: number) => <tr key={i}><td>{l.acc?.code} {l.acc?.name}
        {(['account', 'debit', 'credit', 'activity'] as const).map((n) => <input key={n} type="hidden" name={n} value={n === 'account' ? l.acc?.id ?? '' : l[n]} />)}</td>
        <td className="num">{l.debit ? l.debit.toLocaleString('id-ID') : ''}</td><td className="num">{l.credit ? l.credit.toLocaleString('id-ID') : ''}</td></tr>)}</tbody></table></div>
    <button disabled={pending || !lines.length}>{pending ? 'Memproses…' : 'Posting transaksi'}</button>
  </form>;
}
