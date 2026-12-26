import assert from 'node:assert/strict';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import app, { closeRemoteMcp } from '../src/app.ts';
import { enableReadOnlyLogin } from '../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import { useTestDatabase } from './support/test-database.ts';

useTestDatabase();

let server: Server;
let port: number;

before(async () => {
  await enableReadOnlyLogin(process.env.READONLY_DATABASE_URL ?? '');
  server = app.listen(0);
  port = (server.address() as AddressInfo).port;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await closeRemoteMcp();
});

function statusWithHost(path: string, host: string): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: 'localhost', port, path, headers: { host } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on('error', reject);
    req.end();
  });
}

describe('app', () => {
  test('atende o MCP remoto em /mcp, no mesmo servidor da API', async (t) => {
    const client = new Client({ name: 'teste-app', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://localhost:${port}/mcp`)));
    t.after(() => client.close());

    const { tools } = await client.listTools();

    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      'acompanhar_prazos',
      'ler_edital',
      'ler_oportunidade',
      'listar_oportunidades',
      'listar_universidades',
      'preparar_email',
      'salvar_na_agenda',
    ]);
  });

  test('o /health não é guardado em cache, para mostrar sempre o estado real do banco', async () => {
    const res = await fetch(`http://localhost:${port}/health`);

    assert.doesNotMatch(res.headers.get('cache-control') ?? '', /s-maxage/);
  });

  test('não revela que o servidor é Express', async () => {
    const api = await fetch(`http://localhost:${port}/health`);
    const mcp = await fetch(`http://localhost:${port}/mcp`);

    assert.equal(api.headers.get('x-powered-by'), null);
    assert.equal(mcp.headers.get('x-powered-by'), null);
  });

  test('a checagem de Host do MCP vale só para /mcp', async () => {
    assert.equal(await statusWithHost('/mcp', 'atacante.example'), 403);
    assert.equal(await statusWithHost('/oportunidades', 'atacante.example'), 200);
  });
});
