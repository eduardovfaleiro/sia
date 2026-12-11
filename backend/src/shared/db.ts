import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { config } from './config.ts';

const pool = new Pool({
  connectionString: config.databaseUrl,
  // O padrão é 0 (esperar para sempre): sem isto, um banco inalcançável trava a requisição.
  connectionTimeoutMillis: 5_000,
});

// Sem este handler, um erro numa conexão ociosa do pool derrubaria o processo.
pool.on('error', (err) => {
  console.error('Erro inesperado no pool do Postgres:', err);
});

// casing: chaves camelCase no TypeScript viram colunas snake_case no banco (igual ao drizzle.config.ts).
export const db = drizzle({ client: pool, casing: 'snake_case' });

export async function verificarConexao(): Promise<void> {
  await db.execute(sql`select 1`);
}

export async function fecharConexao(): Promise<void> {
  await pool.end();
}
