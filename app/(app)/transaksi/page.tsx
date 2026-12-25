import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db.mjs';
import { getAccounts, getPeriod } from '@/lib/ui';
import Form from './form';

export default async function Page() {
  await requireUser('admin', 'staf');
  const { today } = await getPeriod();
  const parties = (await q('SELECT DISTINCT party FROM bills ORDER BY party')).map((r) => r.party);
  return <><h1>Transaksi cepat</h1><Form accounts={await getAccounts()} today={today} parties={parties} /></>;
}
