import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export type User = { id: number; name: string; role: 'admin' | 'staf' | 'pimpinan' };

const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('AUTH_SECRET minimal 32 karakter');
  return new TextEncoder().encode(s);
};

export async function createSession(u: User) {
  const token = await new SignJWT({ id: u.id, name: u.name, role: u.role })
    .setProtectedHeader({ alg: 'HS256' }).setExpirationTime('8h').sign(key());
  (await cookies()).set('sesi', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 8 * 3600 });
}

export async function requireUser(...roles: User['role'][]): Promise<User> {
  const token = (await cookies()).get('sesi')?.value;
  let user: User | null = null;
  if (token) try { user = (await jwtVerify(token, key())).payload as unknown as User; } catch {}
  if (!user) redirect('/login');
  if (roles.length && !roles.includes(user.role)) redirect('/?error=' + encodeURIComponent('Peranmu tidak punya akses untuk itu.'));
  return user;
}
