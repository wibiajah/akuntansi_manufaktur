import { requireUser } from '@/lib/auth';
import { getAccounts, getPeriod } from '@/lib/ui';
import Form from './form';

export default async function Page() {
  await requireUser('admin', 'staf');
  const { today } = await getPeriod();
  return <><h1>Transaksi cepat</h1><Form accounts={await getAccounts()} today={today} /></>;
}
