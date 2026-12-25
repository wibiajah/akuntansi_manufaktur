import Link from 'next/link';
import { q } from './db.mjs';

export const rp = (v: number) => (v < 0 ? '(' : '') + Math.abs(v).toLocaleString('id-ID') + (v < 0 ? ')' : '');
export const tgl = (d: string) => d.split('-').reverse().join('/');

export function Notice({ error, ok }: { error?: string; ok?: string }) {
  return <>{error && <p className="notice bad" role="alert">{error}</p>}{ok && <p className="notice good" role="status">{ok}</p>}</>;
}

export async function getPeriod(id?: string) {
  const periods = await q('SELECT * FROM periods ORDER BY start_date');
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const current = periods.find((p) => String(p.id) === id)
    ?? periods.find((p) => p.start_date <= today && today <= p.end_date) ?? periods.at(-1);
  return { periods, current, today };
}

export function PeriodTabs({ periods, current, path }: { periods: any[]; current: any; path: string }) {
  return <nav className="tabs">{periods.map((p) =>
    <Link key={p.id} href={`${path}?periode=${p.id}`} aria-current={p.id === current.id ? 'page' : undefined}>{p.name}</Link>)}</nav>;
}

export const getAccounts = () => q(`SELECT a.id, a.code, a.name, a.is_cash, a.normal_balance, coalesce(sum(l.debit-l.credit),0) saldo
  FROM accounts a LEFT JOIN (journal_lines l JOIN journals j ON j.id=l.journal_id AND j.status='posted') ON l.account_id=a.id
  WHERE a.is_active GROUP BY a.id ORDER BY a.code`);
