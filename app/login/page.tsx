import { login } from '../actions';
import { Notice } from '@/lib/ui';

export default async function Page({ searchParams }: any) {
  const sp = await searchParams;
  return <main className="login">
    <h1>Buku Pabrik</h1>
    <Notice error={sp.error} />
    <form action={login}>
      <label>Email<input name="email" type="email" required defaultValue="admin@demo.test" /></label>
      <label>Password<input name="password" type="password" required defaultValue="demo1234" /></label>
      <button>Masuk</button>
    </form>
    <p>Akun demo: admin@demo.test, staf@demo.test, atau pimpinan@demo.test. Password semuanya demo1234. Seluruh data fiktif.</p>
  </main>;
}
