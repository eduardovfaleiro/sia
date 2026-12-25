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
const database = `sia_migracao_${process.pid}`;
const LAST_OLD_MIGRATION = 7;
const SOURCES_MIGRATION = 8;

const server = new Client({ connectionString: config.databaseUrl });
let client: Client;
let oldMigrationsFolder: string;
let sourcesMigrationsFolder: string;

async function copyMigrationsUpTo(last: number): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'sia-migracoes-'));
  await cp(migrationsFolder, folder, { recursive: true });
  const journalFile = join(folder, 'meta/_journal.json');
  const journal = JSON.parse(await readFile(journalFile, 'utf8')) as { entries: { idx: number }[] };
  journal.entries = journal.entries.filter((entry) => entry.idx <= last);
  await writeFile(journalFile, JSON.stringify(journal));
  return folder;
}

async function rows(query: string) {
  return (await client.query(query)).rows;
}

const viewSnapshot = () =>
  rows(`
    select to_jsonb(v) as linha from oportunidades_ia v order by v.id
  `);

const viewDocsAndGrants = () =>
  rows(`
    select a.attname, format_type(a.atttypid, a.atttypmod) as tipo, col_description(a.attrelid, a.attnum) as descricao,
           obj_description(a.attrelid, 'pg_class') as descricao_da_view, c.relacl::text as permissoes
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    where c.oid = 'oportunidades_ia'::regclass and a.attnum > 0
    order by a.attnum
  `);

describe('migration das origens, com dados já gravados', () => {
  before(async () => {
    assert.ok(config.databaseUrl.endsWith('/sia_test'), 'só roda no servidor de teste');
    await server.connect();
    await server.query(`create database ${database}`);
    const url = new URL(config.databaseUrl);
    url.pathname = database;
    client = new Client({ connectionString: url.href });
    await client.connect();
    oldMigrationsFolder = await copyMigrationsUpTo(LAST_OLD_MIGRATION);
    sourcesMigrationsFolder = await copyMigrationsUpTo(SOURCES_MIGRATION);
  });

  after(async () => {
    await client.end();
    await server.query(`drop database ${database}`);
    await server.end();
    await rm(oldMigrationsFolder, { recursive: true, force: true });
    await rm(sourcesMigrationsFolder, { recursive: true, force: true });
  });

  test('mantém os ids, as fichas e a view, e passa a numerar os novos a partir de 10001', async () => {
    await migrate(drizzle(client), { migrationsFolder: oldMigrationsFolder });
    await client.query(`
      insert into oportunidades_ingestoes default values;
      insert into oportunidades_bruto (wp_id, payload, hash, ingestao_id)
        values (7853, '{"id": 7853}', 'h1', 1), (7000, '{"id": 7000}', 'h2', 1);
      insert into oportunidades (id, titulo, link, publicada_em, modificada_em, conteudo_html, conteudo_texto)
        values (7853, 'Com ficha', 'l1', now(), now(), '<p>a</p>', 'a'),
               (7000, 'Sem ficha', 'l2', now(), now(), '<p>b</p>', 'b');
      insert into oportunidades_fichas (wp_id, paises, prazo, bolsa, publico, versao_ficha, modelo, hash_bruto)
        values (7853, '{DE}', '2999-01-01', 'sim', '{graduacao}', 'v1', 'm', 'h1');
    `);
    const viewBefore = await viewSnapshot();
    const docsBefore = await viewDocsAndGrants();
    const detailsBefore = await rows('select paises, prazo, bolsa, publico, versao_ficha, modelo, hash_bruto, extraida_em from oportunidades_fichas');

    await migrate(drizzle(client), { migrationsFolder: sourcesMigrationsFolder });

    assert.deepEqual(await rows('select id, origem, wp_id, hash from oportunidades_bruto order by id'), [
      { id: 7000, origem: 'oportunidades', wp_id: 7000, hash: 'h2' },
      { id: 7853, origem: 'oportunidades', wp_id: 7853, hash: 'h1' },
    ]);
    assert.deepEqual(await rows('select oportunidade_id from oportunidades_fichas'), [{ oportunidade_id: 7853 }]);
    assert.deepEqual(
      await rows('select paises, prazo, bolsa, publico, versao_ficha, modelo, hash_bruto, extraida_em from oportunidades_fichas'),
      detailsBefore,
    );
    assert.deepEqual(await viewSnapshot(), viewBefore);
    assert.deepEqual(await viewDocsAndGrants(), docsBefore);
    assert.deepEqual(
      await rows(`
        insert into oportunidades_bruto (origem, wp_id, payload, hash, ingestao_id)
        values ('sinter', 7853, '{}', 'h3', 1) returning id
      `),
      [{ id: 10001 }],
    );
  });
});
