import pg from 'pg';

pg.types.setTypeParser(1082, (v) => v); // DATE tetap string YYYY-MM-DD

export function getPool() {
  if (!globalThis.__pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL belum diisi');
    globalThis.__pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  }
  return globalThis.__pool;
}

/** @returns {Promise<any[]>} */
export const q = async (text, params) => (await getPool().query(text, params)).rows;

/** Satu transaksi; kunci advisory membuat posting berjalan bergantian. */
export async function tx(fn) {
  const c = await getPool().connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(1)');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
