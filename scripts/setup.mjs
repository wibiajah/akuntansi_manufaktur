// Membuat tabel dan mengisi data demo bila database masih kosong. Aman dijalankan berulang.
import { existsSync } from 'node:fs';
import { getPool, tx } from '../lib/db.mjs';
import { SCHEMA, seed } from '../lib/schema.mjs';

for (const f of ['.env.local', '.env']) if (existsSync(f)) process.loadEnvFile(f);

await tx(async (c) => {
  await c.query(SCHEMA);
  const { rows } = await c.query('SELECT count(*)::int AS n FROM users');
  if (rows[0].n === 0) { await seed(c); console.log('Data demo dibuat.'); }
  else console.log('Database sudah berisi data, seeder dilewati.');
});
await getPool().end();
