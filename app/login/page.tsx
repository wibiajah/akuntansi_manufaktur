import { login } from '../actions';
import { Notice } from '@/lib/ui';
import { Submit } from '@/lib/client';

export default async function Page({ searchParams }: any) {
  const sp = await searchParams;
  const demo = process.env.DEMO_MODE === 'true';
  return <main className="login"><div className="card">
    <h1>Masuk ke Buku Pabrik</h1>
    <Notice error={sp.error} />
    <form action={login}>
      <label>Email<input name="email" type="email" autoComplete="username" required defaultValue={demo ? 'admin@demo.test' : ''} /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required defaultValue={demo ? 'demo1234' : ''} /></label>
      <Submit>Masuk</Submit>
    </form>
    {demo && <p>Akun demo: admin@demo.test, staf@demo.test, pimpinan@demo.test. Password: demo1234.</p>}
  </div></main>;
}
