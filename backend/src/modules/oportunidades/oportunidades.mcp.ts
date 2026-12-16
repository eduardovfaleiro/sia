import { McpServer } from '@modelcontextprotocol/server';
import pg, { type Pool } from 'pg';
import * as z from 'zod';

export type QueryLimits = { timeoutMs: number; maxRows: number; maxChars: number };
export type QueryResult = { today: string; rows: Record<string, unknown>[]; totalRows: number; truncated: boolean };

export const DEFAULT_LIMITS: QueryLimits = { timeoutMs: 5_000, maxRows: 100, maxChars: 40_000 };

const VIEW = 'oportunidades_ia';
const DATE_AND_TIME_TYPES = new Set([pg.types.builtins.DATE, pg.types.builtins.TIMESTAMP, pg.types.builtins.TIMESTAMPTZ]);

const keepDatesAsText = {
  getTypeParser: (oid: number, format?: 'text' | 'binary') =>
    DATE_AND_TIME_TYPES.has(oid) ? (value: string) => value : pg.types.getTypeParser(oid, format),
};

export async function runReadOnlyQuery(pool: Pool, text: string, limits: QueryLimits): Promise<QueryResult> {
  const client = await pool.connect();
  try {
    await client.query('begin read only');
    await client.query(`set local statement_timeout = ${Math.trunc(limits.timeoutMs)}`);
    const singleStatement = { text, types: keepDatesAsText, queryMode: 'extended' };
    const result = await client.query(singleStatement);
    const today = await client.query<{ today: string }>(
      `select (now() at time zone 'America/Sao_Paulo')::date::text as today`,
    );
    const allRows: Record<string, unknown>[] = result.rows ?? [];
    const rows = fitLimits(allRows, limits);
    return { today: today.rows[0]?.today ?? '', rows, totalRows: allRows.length, truncated: rows.length < allRows.length };
  } finally {
    await client.query('rollback').catch(() => undefined);
    client.release();
  }
}

function fitLimits(rows: Record<string, unknown>[], { maxRows, maxChars }: QueryLimits): Record<string, unknown>[] {
  const kept = rows.slice(0, maxRows);
  while (kept.length > 0 && JSON.stringify(kept).length > maxChars) kept.pop();
  return kept;
}

export async function createOportunidadesMcpServer(pool: Pool, limits: QueryLimits = DEFAULT_LIMITS): Promise<McpServer> {
  const server = new McpServer({ name: 'sia-oportunidades', version: '1.0.0' });

  server.registerTool(
    'consultar',
    {
      description: await describeQueryTool(pool, limits),
      inputSchema: z.object({
        sql: z.string().describe(`Um único comando SELECT (ou WITH ... SELECT) do PostgreSQL sobre a view ${VIEW}.`),
      }),
    },
    async ({ sql }) => {
      try {
        const result = await runReadOnlyQuery(pool, sql, limits);
        return { content: [{ type: 'text', text: JSON.stringify(toToolOutput(result)) }] };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: 'text', text: `A consulta falhou: ${reason}. Corrija o SQL e tente de novo.` }],
          isError: true,
        };
      }
    },
  );

  return server;
}

function toToolOutput({ today, rows, totalRows, truncated }: QueryResult) {
  return { hoje: today, linhas: rows, total_de_linhas: totalRows, cortado: truncated };
}

export type ColumnDoc = { name: string; type: string; description: string | null };
export type ViewDocs = { view: string | null; columns: ColumnDoc[] };

export async function readViewDocs(queryable: Pick<Pool, 'query'>): Promise<ViewDocs> {
  const { rows } = await queryable.query<ViewDocs>(
    `select obj_description($1::regclass, 'pg_class') as view,
            json_agg(json_build_object(
              'name', a.attname,
              'type', format_type(a.atttypid, a.atttypmod),
              'description', col_description(a.attrelid, a.attnum)
            ) order by a.attnum) as columns
     from pg_attribute a
     where a.attrelid = $1::regclass and a.attnum > 0 and not a.attisdropped`,
    [VIEW],
  );
  const docs = rows[0];
  if (!docs) throw new Error(`Não encontrei a documentação da view ${VIEW} no banco`);
  return docs;
}

async function describeQueryTool(pool: Pool, limits: QueryLimits): Promise<string> {
  const docs = await readViewDocs(pool);

  return [
    `Roda uma consulta SQL de leitura (PostgreSQL) na view ${VIEW} e devolve as linhas em JSON, junto com a data de hoje em Brasília.`,
    '',
    docs.view ?? '',
    '',
    'Colunas:',
    ...docs.columns.map((column) => `- ${column.name} (${column.type}): ${column.description ?? 'sem descrição'}`),
    '',
    `Limites: um comando por chamada, só leitura, ${limits.timeoutMs / 1000} s por consulta, até ${limits.maxRows} linhas e ` +
      `${limits.maxChars} caracteres na resposta (o excedente é cortado e "cortado" vem true). ` +
      'Peça só as colunas de que precisa e evite trazer o texto de muitas linhas de uma vez.',
  ].join('\n');
}
