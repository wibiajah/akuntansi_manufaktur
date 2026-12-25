import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { Nav, Submit } from '@/lib/client';
import { Guide } from '@/lib/guide';
import { logout } from '../actions';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <div className="shell">
    <aside>
      <Link href="/" className="brand">Buku Pabrik</Link>
      <Nav write={user.role !== 'pimpinan'} />
      <form action={logout} className="who"><span>{user.name}<small>{user.role}</small></span><Submit>Keluar</Submit></form>
    </aside>
    <main><Guide admin={user.role === 'admin'} write={user.role !== 'pimpinan'} />{children}</main>
  </div>;
}
