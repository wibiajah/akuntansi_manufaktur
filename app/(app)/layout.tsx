import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { logout } from '../actions';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <>
    <header>
      <Link href="/" className="brand">Buku Pabrik</Link>
      <Link href="/jurnal">Jurnal</Link><Link href="/akun">Akun</Link><Link href="/buku-besar">Buku besar</Link>
      <Link href="/neraca-saldo">Neraca saldo</Link><Link href="/laporan">Laporan</Link><Link href="/periode">Periode</Link>
      <form action={logout}><span>{user.name}</span><button>Keluar</button></form>
    </header>
    <main>{children}</main>
  </>;
}
