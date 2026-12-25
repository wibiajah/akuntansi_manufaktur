import { q } from './db.mjs';

/** Sisa tagihan per pihak; pembayaran menutup tagihan tertua lebih dulu. Jurnal yang dibalik diabaikan. */
export async function outstanding(code, sign) {
  const rows = await q(`SELECT j.id, j.number, j.date, b.party, b.due, sum(l.debit-l.credit) v
    FROM journals j JOIN journal_lines l ON l.journal_id=j.id JOIN accounts a ON a.id=l.account_id LEFT JOIN bills b ON b.journal_id=j.id
    WHERE a.code=$1 AND j.status='posted' AND j.type <> 'balik' AND NOT EXISTS(SELECT 1 FROM journals r WHERE r.reversal_of_id=j.id)
    GROUP BY j.id, b.party, b.due ORDER BY j.date, j.id`, [code]);
  const groups = new Map();
  for (const r of rows) {
    const key = (r.party ?? '').trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), { ...r, v: Math.round(Number(r.v) * 100) * sign }]);
  }
  return [...groups.values()].flatMap((g) => {
    const party = g[0].party || 'Tanpa nama';
    let paid = g.reduce((t, r) => t + Math.max(-r.v, 0), 0);
    const open = g.filter((r) => r.v > 0).map((r) => {
      const used = Math.min(paid, r.v); paid -= used;
      return { party, number: r.number, date: r.date, due: r.due, rest: (r.v - used) / 100 };
    }).filter((r) => r.rest);
    return paid ? [...open, { party, number: 'Kelebihan bayar', date: '', due: null, rest: -paid / 100 }] : open;
  });
}
