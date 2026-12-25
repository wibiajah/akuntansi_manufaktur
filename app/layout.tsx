import './globals.css';

export const metadata = { title: 'Buku Pabrik', description: 'Sistem akuntansi manufaktur sederhana (data demo)' };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body>{children}</body></html>;
}
