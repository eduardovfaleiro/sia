import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { after, before, describe, test } from 'node:test';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { Pool } from 'pg';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import {
  createOportunidadesMcpServer,
  runReadOnlyQuery,
  type QueryLimits,
} from '../../../src/modules/oportunidades/oportunidades.mcp.ts';
import { enableReadOnlyLogin } from '../../../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const readOnlyUrl = process.env.READONLY_DATABASE_URL ?? '';
const limits: QueryLimits = { timeoutMs: 2_000, maxRows: 100, maxChars: 40_000 };
let pool: Pool;

before(async () => {
  await enableReadOnlyLogin(readOnlyUrl);
  pool = new Pool({ connectionString: readOnlyUrl, max: 2 });
});

after(async () => {
  await pool.end();
});

const haiku = { schemaVersion: 'v1', model: 'claude-haiku-5-5' };

describe('runReadOnlyQuery', () => {
  test('devolve as linhas da view, com as datas como texto', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })]] });
    await importDetails(
      [{ wpId: 1, countries: ['IT'], deadline: '2027-04-30', scholarship: 'sim', audience: ['graduacao'] }],
      haiku,
    );

    const result = await runReadOnlyQuery(pool, 'select id, prazo from oportunidades_ia order by id', limits);

    assert.deepEqual(result.rows, [
      { id: 10001, prazo: '2027-04-30' },
      { id: 10002, prazo: null },
    ]);
    assert.equal(result.totalRows, 2);
    assert.equal(result.truncated, false);
    assert.match(result.today, /^\d{4}-\d{2}-\d{2}$/);
  });

  test('recusa alterar dados, mesmo em tabela temporária', async () => {
    await assert.rejects(runReadOnlyQuery(pool, 'delete from oportunidades', limits), /read-only transaction/);
    await assert.rejects(runReadOnlyQuery(pool, 'create temp table rascunho (id int)', limits), /read-only transaction/);
  });

  test('recusa mais de um comando na mesma consulta', async () => {
    await assert.rejects(
      runReadOnlyQuery(pool, 'select 1; set statement_timeout = 0', limits),
      /multiple commands/,
    );
  });

  test('interrompe a consulta que passa do tempo', async () => {
    await assert.rejects(
      runReadOnlyQuery(pool, 'select pg_sleep(2)', { ...limits, timeoutMs: 100 }),
      /statement timeout/,
    );
  });

  test('corta pelo número de linhas e avisa', async (t) => {
    await ingestWith(t, { pages: [[1, 2, 3].map((id) => makeWordPressPost({ id }))] });

    const result = await runReadOnlyQuery(pool, 'select id from oportunidades_ia order by id', { ...limits, maxRows: 2 });

    assert.deepEqual(result.rows, [{ id: 10001 }, { id: 10002 }]);
    assert.equal(result.totalRows, 3);
    assert.equal(result.truncated, true);
  });

  test('corta pelo tamanho do texto e avisa', async (t) => {
    await ingestWith(t, { pages: [[1, 2, 3].map((id) => makeWordPressPost({ id }))] });

    const result = await runReadOnlyQuery(pool, 'select id, titulo from oportunidades_ia order by id', {
      ...limits,
      maxChars: 150,
    });

    assert.ok(result.rows.length < 3);
    assert.ok(JSON.stringify(result.rows).length <= 150);
    assert.equal(result.totalRows, 3);
    assert.equal(result.truncated, true);
  });
});

describe('servidor MCP', () => {
  test('carrega sem a conexão principal do banco, só com a de leitura', async () => {
    const { DATABASE_URL, ...envWithoutMainDatabase } = process.env;
    const run = promisify(execFile);

    await run(process.execPath, ['--input-type=module', '-e', "await import('./src/modules/oportunidades/oportunidades.mcp.ts')"], {
      env: envWithoutMainDatabase,
    });
  });

  async function connectClient() {
    const server = await createOportunidadesMcpServer(pool, limits);
    const client = new Client({ name: 'teste', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    return {
      client,
      close: async () => {
        await client.close();
        await server.close();
      },
    };
  }

  function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
    const [first] = result.content as { type: string; text: string }[];
    return first?.text ?? '';
  }

  test('oferece a ferramenta consultar, descrita com a documentação da view', async (t) => {
    const { client, close } = await connectClient();
    t.after(close);

    const { tools } = await client.listTools();

    assert.deepEqual(tools.map((tool) => tool.name), ['consultar']);
    assert.match(tools[0]?.description ?? '', /oportunidades_ia/);
    assert.match(tools[0]?.description ?? '', /nulo NÃO quer dizer encerrado/);
    assert.match(tools[0]?.description ?? '', /situacao/);
    assert.match(tools[0]?.description ?? '', /há mais de 6 meses quase sempre já passou/);
  });

  test('a descrição apresenta a categoria Auxílios', async (t) => {
    const { client, close } = await connectClient();
    t.after(close);

    const { tools } = await client.listTools();

    assert.match(tools[0]?.description ?? '', /auxilios \(só paga um valor/);
  });

  test('consultar devolve o resultado em JSON, com a data de hoje', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });
    const { client, close } = await connectClient();
    t.after(close);

    const result = await client.callTool({
      name: 'consultar',
      arguments: { sql: 'select count(*)::int as total from oportunidades_ia' },
    });

    assert.ok(!result.isError);
    const body = JSON.parse(textOf(result));
    assert.deepEqual(body.linhas, [{ total: 1 }]);
    assert.equal(body.total_de_linhas, 1);
    assert.equal(body.cortado, false);
    assert.match(body.hoje, /^\d{4}-\d{2}-\d{2}$/);
  });

  test('um erro de SQL volta como erro para a IA corrigir a consulta', async (t) => {
    const { client, close } = await connectClient();
    t.after(close);

    const result = await client.callTool({
      name: 'consultar',
      arguments: { sql: 'select coluna_que_nao_existe from oportunidades_ia' },
    });

    assert.equal(result.isError, true);
    assert.match(textOf(result), /coluna_que_nao_existe/);
  });
});
