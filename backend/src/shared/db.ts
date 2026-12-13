import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { config } from './config.ts';

const pool = new Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('Erro inesperado no pool do Postgres:', err);
});

export const db = drizzle({ client: pool });

export async function checkConnection(): Promise<void> {
  await db.execute(sql`select 1`);
}

export async function closeConnection(): Promise<void> {
  await pool.end();
}
