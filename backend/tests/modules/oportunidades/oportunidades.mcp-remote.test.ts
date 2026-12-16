import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';
import { after, before, describe, test } from 'node:test';
import { Client, InMemoryTransport, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { Pool } from 'pg';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import { enableReadOnlyLogin } from '../../../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import {
  createMcpHttpApp,
  createSnapshotMcpServer,
  MAX_IDS_PER_READ,
} from '../../../src/modules/oportunidades/oportunidades.mcp-remote.ts';
import { loadSnapshot, type Snapshot } from '../../../src/modules/oportunidades/oportunidades.snapshot.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const readOnlyUrl = process.env.READONLY_DATABASE_URL ?? '';
const haiku = { schemaVersion: 'v1', model: 'claude-haiku-5-5' };
let pool: Pool;

before(async () => {
  await enableReadOnlyLogin(readOnlyUrl);
  pool = new Pool({ connectionString: readOnlyUrl, max: 2 });
});

after(async () => {
  await pool.end();
});

type ToolResult = Awaited<ReturnType<Client['callTool']>>;

function textOf(result: ToolResult): string {
  const [first] = result.content as { type: string; text: string }[];
  return first?.text ?? '';
}

async function connect(snapshot: Snapshot) {
  const server = createSnapshotMcpServer(snapshot);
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

async function seedTwoPosts(t: Parameters<typeof ingestWith>[0]) {
  await ingestWith(t, {
    pages: [
      [
        makeWordPressPost({ id: 1, date_gmt: '2026-01-10T12:00:00', title: { rendered: 'Bolsa na Itália' } }),
        makeWordPressPost({ id: 2, date_gmt: '2026-03-10T12:00:00', title: { rendered: 'Escola de verão' } }),
      ],
    ],
  });
  await importDetails(
    [{ wpId: 1, countries: ['IT'], deadline: '2999-04-30', scholarship: 'sim', audience: ['graduacao'] }],
    haiku,
  );
}

describe('loadSnapshot', () => {
  test('copia a view inteira, com a documentação e a data de hoje em Brasília', async (t) => {
    await seedTwoPosts(t);

    const snapshot = await loadSnapshot(pool);

    assert.match(snapshot.today, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(
      snapshot.entries.map((entry) => [entry.id, entry.situacao, entry.prazo]),
      [
        [2, 'sem_ficha', null],
        [1, 'aberta', '2999-04-30'],
      ],
    );
    assert.equal(snapshot.texts.get(1)?.link, makeWordPressPost().link);
    assert.ok(snapshot.columns.some((column) => column.name === 'situacao' && column.description));
  });
});

describe('servidor MCP remoto', () => {
  test('carrega sem a conexão principal do banco', async () => {
    const { DATABASE_URL, ...envWithoutMainDatabase } = process.env;

    await promisify(execFile)(
      process.execPath,
      ['--input-type=module', '-e', "await import('./src/modules/oportunidades/oportunidades.mcp-remote.ts')"],
      { env: envWithoutMainDatabase },
    );
  });

  test('oferece só as duas ferramentas de leitura da cópia, descritas com os campos e a regra dos posts antigos', async (t) => {
    await seedTwoPosts(t);
    const { client, close } = await connect(await loadSnapshot(pool));
    t.after(close);

    const { tools } = await client.listTools();
    const list = tools.find((tool) => tool.name === 'listar_oportunidades');

    assert.deepEqual(tools.map((tool) => tool.name).sort(), ['ler_oportunidade', 'listar_oportunidades']);
    assert.match(list?.description ?? '', /nulo NÃO quer dizer encerrado/);
    assert.match(list?.description ?? '', /há mais de 6 meses/);
    assert.match(list?.description ?? '', /ler_oportunidade/);
  });

  test('listar devolve todas as oportunidades numa tabela compacta, com a data de hoje', async (t) => {
    await seedTwoPosts(t);
    const { client, close } = await connect(await loadSnapshot(pool));
    t.after(close);

    const body = JSON.parse(textOf(await client.callTool({ name: 'listar_oportunidades', arguments: {} })));

    assert.match(body.hoje, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(body.total, 2);
    assert.deepEqual(body.colunas, ['id', 'titulo', 'publicada_em', 'prazo', 'situacao', 'paises', 'bolsa', 'publico']);
    assert.deepEqual(body.oportunidades, [
      [2, 'Escola de verão', '2026-03-10', null, 'sem_ficha', null, null, null],
      [1, 'Bolsa na Itália', '2026-01-10', '2999-04-30', 'aberta', ['IT'], 'sim', ['graduacao']],
    ]);
  });

  test('listar aceita filtros opcionais por situação, país e data de publicação', async (t) => {
    await seedTwoPosts(t);
    const { client, close } = await connect(await loadSnapshot(pool));
    t.after(close);

    async function idsFor(args: Record<string, unknown>) {
      const body = JSON.parse(textOf(await client.callTool({ name: 'listar_oportunidades', arguments: args })));
      return body.oportunidades.map((row: unknown[]) => row[0]);
    }

    assert.deepEqual(await idsFor({ situacao: ['aberta'] }), [1]);
    assert.deepEqual(await idsFor({ pais: 'IT' }), [1]);
    assert.deepEqual(await idsFor({ publicada_desde: '2026-02-01' }), [2]);
    assert.deepEqual(await idsFor({ situacao: ['encerrada'] }), []);
  });

  test('ler devolve o texto e o link de cada id pedido e avisa quais não existem', async (t) => {
    await seedTwoPosts(t);
    const { client, close } = await connect(await loadSnapshot(pool));
    t.after(close);

    const body = JSON.parse(textOf(await client.callTool({ name: 'ler_oportunidade', arguments: { ids: [1, 99] } })));

    assert.deepEqual(body.nao_encontrados, [99]);
    assert.equal(body.oportunidades.length, 1);
    assert.equal(body.oportunidades[0].id, 1);
    assert.equal(body.oportunidades[0].link, makeWordPressPost().link);
    assert.equal(typeof body.oportunidades[0].texto, 'string');
  });

  test(`ler recusa mais de ${MAX_IDS_PER_READ} ids por chamada`, async (t) => {
    await seedTwoPosts(t);
    const { client, close } = await connect(await loadSnapshot(pool));
    t.after(close);

    const ids = Array.from({ length: MAX_IDS_PER_READ + 1 }, (_, index) => index + 1);
    const result = await client.callTool({ name: 'ler_oportunidade', arguments: { ids } });

    assert.equal(result.isError, true);
  });
});

describe('MCP remoto por HTTP', () => {
  async function serve(options: Partial<Parameters<typeof createMcpHttpApp>[0]> = {}) {
    const snapshot = await loadSnapshot(pool);
    const app = createMcpHttpApp({
      getSnapshot: async () => snapshot,
      requestsPerMinute: 100,
      allowedHosts: ['localhost', '127.0.0.1'],
      ...options,
    });
    const server: Server = app.listen(0);
    const url = new URL(`http://localhost:${(server.address() as AddressInfo).port}/mcp`);
    return { url, close: () => new Promise((resolve) => server.close(resolve)) };
  }

  async function connectOver(url: URL) {
    const client = new Client({ name: 'teste-http', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(url));
    return client;
  }

  test('um cliente MCP de verdade conecta por HTTP e lê a cópia', async (t) => {
    await seedTwoPosts(t);
    const http = await serve();
    t.after(http.close);
    const client = await connectOver(http.url);
    t.after(() => client.close());

    const body = JSON.parse(textOf(await client.callTool({ name: 'listar_oportunidades', arguments: {} })));

    assert.equal(body.total, 2);
  });

  test('limita os pedidos por IP', async (t) => {
    const http = await serve({ requestsPerMinute: 2 });
    t.after(http.close);

    const statuses = [];
    for (let i = 0; i < 3; i += 1) {
      const res = await fetch(http.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      statuses.push(res.status);
    }

    assert.equal(statuses[2], 429);
  });

  test('recusa pedidos com um Host que não é o do servidor', async (t) => {
    const http = await serve();
    t.after(http.close);

    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(
        { hostname: 'localhost', port: http.url.port, path: '/mcp', method: 'POST', headers: { host: 'atacante.example' } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on('error', reject);
      req.end('{}');
    });

    assert.equal(status, 403);
  });
});
