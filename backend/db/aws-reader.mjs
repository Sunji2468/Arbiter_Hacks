// One-time provisioning. Keep the administrator connection out of AWS.
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const url = new URL(process.env.DATABASE_URL);
if (!url.username.startsWith('postgres.') || !url.hostname.endsWith('.pooler.supabase.com')) {
  throw new Error('Expected a Supabase session pooler URL.');
}
url.searchParams.set('sslmode', 'verify-full');
const client = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 10000 });
const password = randomBytes(32).toString('hex');
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query(`CREATE ROLE reloop_reader LOGIN PASSWORD '${password}' CONNECTION LIMIT 10`);
  await client.query('GRANT USAGE ON SCHEMA public TO reloop_reader');
  await client.query('GRANT SELECT ON public.recognition_products TO reloop_reader');
  await client.query('CREATE POLICY reloop_read_active ON public.recognition_products FOR SELECT TO reloop_reader USING (active)');
  url.username = url.username.replace(/^postgres\./, 'reloop_reader.');
  url.password = password;
  execFileSync('aws', ['secretsmanager', 'create-secret', '--name', 'reloop/api/database',
    '--secret-string', 'file:///dev/stdin'], { input: url.href, stdio: ['pipe','ignore','inherit'] });
  await client.query('COMMIT');
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('Database reader setup failed:', err.code ?? err.status ?? 'connection error');
  process.exitCode = 1;
} finally {
  await client.end();
}
