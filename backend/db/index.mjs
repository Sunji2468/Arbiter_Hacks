import pg from 'pg';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL in backend/.env.');
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 3000 });
pool.on('error', err => console.error('PostgreSQL connection error:', err.message));

export async function listProducts() {
  const { rows } = await pool.query('SELECT id, name FROM recognition_products ORDER BY id');
  if (!rows.length) throw new Error('Recognition catalog is empty. Run npm run db:init.');
  return rows;
}
