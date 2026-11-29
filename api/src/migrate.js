import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');

const migrationPath = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'migrations', '001_initial.sql');
const migration = await readFile(migrationPath, 'utf8');
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  await pool.query(migration);
  console.log(JSON.stringify({ event: 'migration_applied', migration: '001_initial.sql' }));
} finally {
  await pool.end();
}
