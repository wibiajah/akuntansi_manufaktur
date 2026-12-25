import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { getPeriod } from '@/lib/ui';
import Form from './form';

export default async function Page() {
  await requireUser('admin', 'staf');
  const accounts = await q('SELECT id, code, name, is_cash FROM accounts WHERE is_active ORDER BY code');
  const templates = await q(`SELECT t.id, t.name, json_agg(json_build_object('account', l.account_id, 'side', l.side) ORDER BY l.id) lines
    FROM templates t JOIN template_lines l ON l.template_id=t.id GROUP BY t.id ORDER BY t.id`);
  const { today } = await getPeriod();
  return <><h1>Buat jurnal</h1><Form accounts={accounts} templates={templates} today={today} /></>;
}
