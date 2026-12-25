'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFormStatus } from 'react-dom';

const menu = [['/', 'Ringkasan'], ['/jurnal', 'Jurnal'], ['/akun', 'Daftar akun'], ['/buku-besar', 'Buku besar'],
  ['/neraca-saldo', 'Neraca saldo'], ['/laporan', 'Laporan'], ['/periode', 'Periode']];

export function Nav() {
  const path = usePathname();
  return <nav aria-label="Menu utama">{menu.map(([href, label]) =>
    <Link key={href} href={href} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}>{label}</Link>)}</nav>;
}

export function Submit({ children, confirm, className }: { children: React.ReactNode; confirm?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
    {pending ? 'Memproses…' : children}</button>;
}
