import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { config } from './config.ts';

const pool = new Pool({ connectionString: config.databaseUrl });

// Sem este handler, um erro numa conexão ociosa do pool derrubaria o processo.
pool.on('error', (err) => {
  console.error('Erro inesperado no pool do Postgres:', err);
});

export const db = drizzle({ client: pool });

export async function verificarConexao(): Promise<void> {
  await db.execute(sql`select 1`);
}

export async function fecharConexao(): Promise<void> {
  await pool.end();
}
