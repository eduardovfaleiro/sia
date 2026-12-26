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
const database = `sia_view_${process.pid}`;
const LAST_OLD_MIGRATION = 10;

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

type Post = {
  id: number;
  source?: 'oportunidades' | 'sinter';
  principal?: number;
  isResult?: boolean;
  removed?: boolean;
  text?: string;
};

async function insertPost({ id, source = 'oportunidades', principal, isResult = false, removed = false, text }: Post) {
  await client.query(
    `insert into oportunidades_bruto (id, origem, wp_id, payload, hash, ingestao_id) values ($1, $2, $1, '{}', 'h', 1)`,
    [id, source],
  );
  await client.query(
    `insert into oportunidades
       (id, titulo, link, publicada_em, modificada_em, conteudo_html, conteudo_texto, principal_id, eh_resultado, removida_em)
     values ($1, 'Post ' || $1::int, 'l' || $1::int, timestamptz '2026-01-01 12:00Z' + ($1::int % 7) * interval '1 day',
       now(), '', $2, $3, $4, case when $5::boolean then now() end)`,
    [id, text ?? `texto ${id}`, principal ?? null, isResult, removed],
  );
}

type Ficha = { kind?: string; opensAt?: string; deadline?: string; audience?: string };

async function insertFicha(id: number, { kind = 'abertura', opensAt, deadline, audience = '{}' }: Ficha) {
  await client.query(
    `insert into oportunidades_fichas
       (oportunidade_id, paises, prazo, prazo_trecho, abre_em, bolsa, publico, versao_ficha, modelo, hash_bruto,
        tipo_publicacao, tipo, resumo)
     values ($1, '{DE}', $2::date, $2::text, $3::date, 'sim', $4::publico_alvo[], 'v2', 'm', 'h',
       $5::tipo_publicacao, 'intercambio', 'r')`,
    [id, deadline ?? null, opensAt ?? null, audience, kind],
  );
}

async function insertDocument(url: string, available: boolean, links: [post: number, title: string][]) {
  const [{ id }] = await rows(`
    insert into oportunidades_documentos (url, hash, texto, situacao, motivo)
    values ('${url}', ${available ? "'h', 'texto do pdf', 'disponivel', null" : "null, null, 'indisponivel', 'x'"})
    returning id
  `);
  for (const [post, title] of links) {
    await client.query('insert into oportunidades_documentos_vinculos values ($1, $2, $3)', [post, id, title]);
  }
}

async function seed() {
  await client.query('insert into oportunidades_ingestoes default values');

  await insertPost({ id: 1 });
  await insertPost({ id: 2, principal: 1, source: 'sinter' });
  await insertPost({ id: 3, principal: 1, text: '' });
  await insertPost({ id: 4, principal: 1, removed: true });
  await insertFicha(1, { opensAt: '2999-01-01', deadline: '2999-02-01' });
  await insertFicha(2, { kind: 'retificacao', deadline: '2999-03-01' });
  await insertFicha(4, { kind: 'retificacao', deadline: '2999-09-01' });

  await insertPost({ id: 10 });
  await insertPost({ id: 11, principal: 10 });
  await insertFicha(10, { opensAt: '2999-05-01' });
  await insertFicha(11, { kind: 'retificacao', deadline: '2999-03-01' });

  await insertPost({ id: 20 });
  await insertPost({ id: 21, principal: 20 });
  await insertFicha(20, { opensAt: '2999-01-01' });
  await insertFicha(21, { kind: 'retificacao', opensAt: '2999-02-01', deadline: '2999-03-01' });

  await insertPost({ id: 30 });
  await insertFicha(30, { opensAt: '2000-01-01' });

  await insertPost({ id: 40 });
  await insertPost({ id: 41, principal: 40 });
  await insertFicha(40, { opensAt: '2999-03-01' });
  await insertFicha(41, { kind: 'retificacao', deadline: '2999-03-01' });

  await insertPost({ id: 50 });
  await insertPost({ id: 51, principal: 50 });
  await insertFicha(51, { deadline: '2000-01-01' });

  await insertPost({ id: 60, isResult: true });
  await insertPost({ id: 61, source: 'sinter' });
  await insertFicha(61, { audience: '{pos_graduacao}' });
  await insertPost({ id: 62, removed: true });
  await insertPost({ id: 63, principal: 62 });

  await insertDocument('https://a', true, [[1, 'Edital'], [2, 'Edital de novo'], [50, 'Edital']]);
  await insertDocument('https://b', false, [[2, 'Anexo']]);
  await insertDocument('https://c', true, [[3, 'Anexo C'], [2, 'Anexo C']]);
  await insertDocument('https://d', true, [[4, 'De removida']]);
}

const opportunities = () => rows('select * from oportunidades_ia order by id');
const notices = () => rows('select * from editais_ia order by oportunidade_id, documento_id');

const metadata = () =>
  rows(`
    select c.relname, c.relacl::text, a.attnum, a.attname, format_type(a.atttypid, a.atttypmod) as type,
      col_description(c.oid, a.attnum) as column_comment, obj_description(c.oid, 'pg_class') as view_comment
    from pg_class c
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where c.relname in ('oportunidades_ia', 'editais_ia')
    order by c.relname, a.attnum
  `);

describe('migration que acelera a view do ouro', () => {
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

  test('mantém linhas, comentários e grants, e completa abre_em com o da principal', async () => {
    await migrate(drizzle(client), { migrationsFolder: oldMigrationsFolder });
    await seed();
    const viewBefore = await opportunities();
    const noticesBefore = await notices();
    const metadataBefore = await metadata();

    await migrate(drizzle(client), { migrationsFolder });

    const viewAfter = await opportunities();
    const withoutOpening = (view: typeof viewAfter) => view.map(({ abre_em, ...row }) => row);
    assert.deepEqual(withoutOpening(viewAfter), withoutOpening(viewBefore));
    assert.deepEqual(await notices(), noticesBefore);
    const ignoringKindComment = (columns: typeof metadataBefore) =>
      columns.map((column) =>
        column.relname === 'oportunidades_ia' && column.attname === 'tipo' ? { ...column, column_comment: null } : column,
      );
    assert.deepEqual(ignoringKindComment(await metadata()), ignoringKindComment(metadataBefore));

    const openings = await rows('select id, abre_em::text from oportunidades_ia order by id');
    assert.deepEqual(openings, [
      { id: 1, abre_em: '2999-01-01' },
      { id: 10, abre_em: null },
      { id: 20, abre_em: '2999-02-01' },
      { id: 30, abre_em: '2000-01-01' },
      { id: 40, abre_em: '2999-03-01' },
      { id: 50, abre_em: null },
    ]);
  });
});
