'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFormStatus } from 'react-dom';

const menu = [['/', 'Ringkasan'], ['/transaksi', 'Transaksi cepat'], ['/jurnal', 'Jurnal'], ['/piutang', 'Piutang & utang'], ['/akun', 'Daftar akun'], ['/buku-besar', 'Buku besar'],
  ['/neraca-saldo', 'Neraca saldo'], ['/produksi', 'Stok & produksi'], ['/laporan', 'Laporan'], ['/periode', 'Periode']];

export function Nav({ write }: { write: boolean }) {
  const path = usePathname();
  return <nav aria-label="Menu utama">{menu.filter(([href]) => write || href !== '/transaksi').map(([href, label]) =>
    <Link key={href} href={href} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}>{label}</Link>)}</nav>;
}

export function Submit({ children, confirm, className }: { children: React.ReactNode; confirm?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} onClick={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
    {pending ? 'Memproses…' : children}</button>;
}

export function Export({ name }: { name: string }) {
  function csv() {
    const out: string[] = [];
    document.querySelectorAll('main section').forEach((s) => {
      out.push(s.querySelector('h2')?.textContent ?? '');
      s.querySelectorAll('tr').forEach((tr) => out.push([...tr.cells].map((c) => {
        let v = c.textContent ?? '';
        if (c.classList.contains('num') && c.tagName === 'TD') v = v.replace(/\./g, '').replace(/^\((.*)\)$/, '-$1');
        else if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`; // cegah teks dijalankan sebagai rumus di Excel
        return `"${v.replace(/"/g, '""')}"`;
      }).join(';')));
      out.push('');
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + out.join('\r\n')], { type: 'text/csv' }));
    a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(a.href);
  }
  return <div className="row noprint"><button type="button" onClick={csv}>Unduh Excel (CSV)</button>
    <button type="button" className="plain" onClick={() => window.print()}>Cetak atau simpan PDF</button></div>;
}
