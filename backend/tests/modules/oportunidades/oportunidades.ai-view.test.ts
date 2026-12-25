import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { sql, type SQL } from 'drizzle-orm';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import type { OportunidadeDetails } from '../../../src/modules/oportunidades/oportunidades.details.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const haiku = { schemaVersion: 'v1', model: 'claude-haiku-5-5' };

function details(wpId: number, overrides: Partial<OportunidadeDetails> = {}): OportunidadeDetails {
  return { wpId, countries: ['IT'], deadline: '2027-04-30', scholarship: 'sim', audience: ['graduacao'], ...overrides };
}

async function brasiliaDate(daysFromToday: number): Promise<string> {
  const result = await db.execute<{ day: string }>(
    sql`select ((now() at time zone 'America/Sao_Paulo')::date + ${daysFromToday}::int)::text as day`,
  );
  return result.rows[0]!.day;
}

async function situationById(): Promise<Record<number, string>> {
  const result = await db.execute<{ id: number; situacao: string }>(sql`select id, situacao from oportunidades_ia`);
  return Object.fromEntries(result.rows.map((row) => [row.id, row.situacao]));
}

async function asReadOnlyRole(query: SQL) {
  return await db.transaction(async (tx) => {
    await tx.execute(sql`set local role sia_leitura`);
    return await tx.execute(query);
  });
}

function permissionDenied(error: Error): boolean {
  return /permission denied/.test(String(error.cause ?? error));
}

describe('view oportunidades_ia', () => {
  test('junta a oportunidade, a ficha e o texto em Markdown', async (t) => {
    await ingestWith(t, {
      pages: [
        [
          makeWordPressPost({
            id: 1,
            title: { rendered: 'Bolsa &#8211; Itália' },
            date_gmt: '2026-11-03T02:00:00',
            content: { rendered: '<p>Veja o <a href="https://x.org/edital">edital</a></p>' },
          }),
        ],
      ],
    });
    await importDetails([details(1, { countries: ['BR', 'IT'], audience: ['graduacao', 'outros'] })], haiku);

    const result = await db.execute(
      sql`select id, titulo, link, publicada_em::text, prazo::text, paises, bolsa, publico, texto from oportunidades_ia`,
    );

    assert.deepEqual(result.rows, [
      {
        id: 10001,
        titulo: 'Bolsa – Itália',
        link: makeWordPressPost({ id: 1 }).link,
        publicada_em: '2026-11-02',
        prazo: '2027-04-30',
        paises: ['BR', 'IT'],
        bolsa: 'sim',
        publico: ['graduacao', 'outros'],
        texto: 'Veja o [edital](https://x.org/edital)',
      },
    ]);
  });

  test('calcula a situação a partir do prazo e da data de hoje em Brasília', async (t) => {
    await ingestWith(t, { pages: [[1, 2, 3, 4].map((id) => makeWordPressPost({ id }))] });
    await importDetails(
      [
        details(1, { deadline: await brasiliaDate(0) }),
        details(2, { deadline: await brasiliaDate(-1) }),
        details(3, { deadline: null }),
      ],
      haiku,
    );

    assert.deepEqual(await situationById(), {
      10001: 'aberta',
      10002: 'encerrada',
      10003: 'prazo_nao_informado',
      10004: 'sem_ficha',
    });
  });

  test('o prazo de hoje em Brasília continua aberto, qualquer que seja o fuso da sessão', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });
    await importDetails([details(1, { deadline: await brasiliaDate(0) })], haiku);

    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`set local timezone to 'Pacific/Kiritimati'`);
      return await tx.execute<{ situacao: string }>(sql`select situacao from oportunidades_ia`);
    });

    assert.equal(result.rows[0]?.situacao, 'aberta');
  });

  test('não mostra posts removidos do site', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })]] });
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });

    assert.deepEqual(Object.keys(await situationById()), ['10001']);
  });

  test('mostra também o que veio da SINTER, cada publicação com o seu id interno', async (t) => {
    await ingestWith(t, {
      pages: [[makeWordPressPost({ id: 1 })]],
      sinter: { posts: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })]], pages: [makeWordPressPost({ id: 3 })] },
    });
    await importDetails([details(1)], haiku);

    assert.deepEqual(await situationById(), { 10001: 'aberta', 10002: 'sem_ficha', 10003: 'sem_ficha', 10004: 'sem_ficha' });
  });

  test('cada coluna tem uma descrição para a IA', async () => {
    const result = await db.execute<{ coluna: string; descricao: string | null }>(sql`
      select a.attname as coluna, col_description(a.attrelid, a.attnum) as descricao
      from pg_attribute a
      where a.attrelid = 'oportunidades_ia'::regclass and a.attnum > 0 and not a.attisdropped
    `);

    assert.ok(result.rows.length > 0);
    assert.deepEqual(result.rows.filter((row) => !row.descricao).map((row) => row.coluna), []);
    const view = await db.execute<{ descricao: string | null }>(
      sql`select obj_description('oportunidades_ia'::regclass, 'pg_class') as descricao`,
    );
    assert.ok(view.rows[0]?.descricao);
  });
});

describe('papel sia_leitura', () => {
  test('lê a view', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });

    const result = await asReadOnlyRole(sql`select id from oportunidades_ia`);

    assert.deepEqual(result.rows, [{ id: 10001 }]);
  });

  test('não lê as tabelas', async () => {
    for (const table of ['oportunidades', 'oportunidades_fichas', 'oportunidades_bruto', 'oportunidades_ingestoes']) {
      await assert.rejects(asReadOnlyRole(sql.raw(`select 1 from ${table}`)), permissionDenied, table);
    }
  });

  test('não altera nada', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });

    await assert.rejects(asReadOnlyRole(sql`delete from oportunidades`), permissionDenied);
    await assert.rejects(asReadOnlyRole(sql`create table invasora (id int)`), permissionDenied);
    assert.equal(Object.keys(await situationById()).length, 1);
  });
});
