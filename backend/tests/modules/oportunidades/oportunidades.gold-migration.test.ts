import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';
import { config } from '../../../src/shared/config.ts';

const migrationsFolder = join(import.meta.dirname, '../../../drizzle');
const database = `sia_ouro_${process.pid}`;
const LAST_OLD_MIGRATION = 8;

const server = new Client({ connectionString: config.databaseUrl });
let client: Client;
let oldMigrationsFolder: string;

async function copyOldMigrations(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'sia-migracoes-'));
  await cp(migrationsFolder, folder, { recursive: true });
  const journalFile = join(folder, 'meta/_journal.json');
  const journal = JSON.parse(await readFile(journalFile, 'utf8')) as { entries: { idx: number }[] };
  journal.entries = journal.entries.filter((entry) => entry.idx <= LAST_OLD_MIGRATION);
  await writeFile(journalFile, JSON.stringify(journal));
  return folder;
}

async function rows(query: string) {
  return (await client.query(query)).rows;
}

const oldColumns = () =>
  rows(`
    select id, titulo, link, publicada_em::text, prazo::text, situacao, paises, bolsa, publico, texto
    from oportunidades_ia order by id
  `);

const details = () =>
  rows(`
    select oportunidade_id, paises, prazo, bolsa, publico, versao_ficha, modelo, hash_bruto, extraida_em
    from oportunidades_fichas order by oportunidade_id
  `);

describe('migration do ouro, com dados já gravados', () => {
  before(async () => {
    assert.ok(config.databaseUrl.endsWith('/sia_test'), 'só roda no servidor de teste');
    await server.connect();
    await server.query(`create database ${database}`);
    const url = new URL(config.databaseUrl);
    url.pathname = database;
    client = new Client({ connectionString: url.href });
    await client.connect();
    oldMigrationsFolder = await copyOldMigrations();
  });

  after(async () => {
    await client.end();
    await server.query(`drop database ${database}`);
    await server.end();
    await rm(oldMigrationsFolder, { recursive: true, force: true });
  });

  test('mantém as fichas v1 e os ids, e as mostra como não processadas', async () => {
    await migrate(drizzle(client), { migrationsFolder: oldMigrationsFolder });
    await client.query(`
      insert into oportunidades_ingestoes default values;
      insert into oportunidades_bruto (id, origem, wp_id, payload, hash, ingestao_id)
        values (7853, 'oportunidades', 7853, '{}', 'h1', 1), (7000, 'oportunidades', 7000, '{}', 'h2', 1);
      insert into oportunidades (id, titulo, link, publicada_em, modificada_em, conteudo_html, conteudo_texto)
        values (7853, 'Com ficha', 'l1', now(), now(), '<p>a</p>', 'a'),
               (7000, 'Sem ficha', 'l2', now(), now(), '<p>b</p>', 'b');
      insert into oportunidades_fichas (oportunidade_id, paises, prazo, bolsa, publico, versao_ficha, modelo, hash_bruto)
        values (7853, '{DE}', '2999-01-01', 'sim', '{graduacao}', 'v1', 'm', 'h1');
    `);
    const viewBefore = await oldColumns();
    const detailsBefore = await details();

    await migrate(drizzle(client), { migrationsFolder });

    assert.deepEqual(await details(), detailsBefore);
    assert.deepEqual(await oldColumns(), viewBefore);
    assert.deepEqual(await rows('select id, tipo, resumo, fontes is not null as fontes from oportunidades_ia order by id'), [
      { id: 7000, tipo: 'nao_processadas', resumo: null, fontes: true },
      { id: 7853, tipo: 'nao_processadas', resumo: null, fontes: true },
    ]);
    assert.deepEqual(await rows('select tipo_publicacao, resumo, hash_fontes from oportunidades_fichas'), [
      { tipo_publicacao: null, resumo: null, hash_fontes: null },
    ]);
    assert.deepEqual(await rows('select eh_resultado, principal_id from oportunidades where id = 7000'), [
      { eh_resultado: false, principal_id: null },
    ]);
  });
});
