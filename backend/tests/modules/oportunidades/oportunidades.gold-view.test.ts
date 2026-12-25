import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { eq, sql, type SQL } from 'drizzle-orm';
import { saveFicha, savePrincipals } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';
import {
  editaisAi,
  oportunidades,
  oportunidadesAi,
  universidadesAi,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import type { PublicationSource } from '../../../src/modules/oportunidades/oportunidades.source.ts';
import { universidadesConvenios } from '../../../src/modules/universidades/universidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost, pdfReply } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const EDITAL = 'https://sinter.ufsc.br/files/edital.pdf';
const GONE = 'https://sinter.ufsc.br/files/sumiu.pdf';

const post = (id: number, overrides: Parameters<typeof makeWordPressPost>[0] = {}) =>
  makeWordPressPost({ id, date_gmt: `2026-0${id}-10T12:00:00`, ...overrides });

async function save(wpId: number, ficha: Partial<Ficha>, source: PublicationSource = 'oportunidades') {
  await saveFicha(await idOf(wpId, source), makeFicha(ficha), {
    model: 'm',
    version: 'v2',
    rawHash: 'h',
    sourcesHash: 's',
  });
}

const goldIds = async () =>
  (await db.select({ id: oportunidadesAi.id }).from(oportunidadesAi).orderBy(oportunidadesAi.id)).map((row) => row.id);

async function seedGroup(t: TestContext) {
  await ingestWith(t, {
    pages: [[post(1, { content: { rendered: `<a href="${EDITAL}">Edital</a>` } })]],
    sinter: {
      posts: [
        [
          post(2, {
            title: { rendered: 'Retificação' },
            content: { rendered: `<a href="${EDITAL}">Edital</a> <a href="${GONE}">Anexo</a>` },
          }),
        ],
      ],
    },
    documents: { [EDITAL]: pdfReply('Texto do edital'), [GONE]: () => new Response(null, { status: 404 }) },
  });
  const [main, amendment] = [await idOf(1), await idOf(2, 'sinter')];
  await db.transaction((tx) => savePrincipals(tx, new Map([[amendment, main]])));
  return { main, amendment };
}

describe('view oportunidades_ia', () => {
  test('mostra as duas origens com o id interno, e separa o que ainda não foi processado', async (t) => {
    await ingestWith(t, { pages: [[post(1)]], sinter: { posts: [[post(2)]] } });
    await save(1, { kind: 'eventos_premios' });

    const rows = await db
      .select({ id: oportunidadesAi.id, kind: oportunidadesAi.kind, status: oportunidadesAi.status })
      .from(oportunidadesAi)
      .orderBy(oportunidadesAi.id);

    assert.deepEqual(rows, [
      { id: await idOf(1), kind: 'eventos_premios', status: 'prazo_nao_informado' },
      { id: await idOf(2, 'sinter'), kind: 'nao_processadas', status: 'sem_ficha' },
    ]);
  });

  test('deixa de fora resultado, notícia, removida e resultado ainda não processado', async (t) => {
    const posts = [post(1), post(2), post(3), post(4), post(5, { title: { rendered: 'Resultado final' } })];
    await ingestWith(t, { pages: [posts] });
    await save(1, { publicationKind: 'retificacao' });
    await save(2, { publicationKind: 'resultado', kind: null });
    await save(3, { publicationKind: 'noticia', kind: null });
    await db.update(oportunidades).set({ removedAt: new Date() }).where(eq(oportunidades.id, await idOf(4)));

    assert.deepEqual(await goldIds(), [await idOf(1)]);
  });

  test('da SINTER, deixa de fora o que não é para a graduação', async (t) => {
    const posts = [post(1), post(2), post(3)];
    await ingestWith(t, { pages: [[post(1)]], sinter: { posts: [posts] } });
    await save(1, { audience: ['pos_graduacao'] });
    await save(1, { audience: ['pos_graduacao'] }, 'sinter');
    await save(2, { audience: ['graduacao', 'pos_graduacao'] }, 'sinter');
    await save(3, { audience: [] }, 'sinter');

    assert.deepEqual(await goldIds(), [await idOf(1), await idOf(2, 'sinter'), await idOf(3, 'sinter')]);
  });

  test('uma linha por oportunidade, com o prazo da retificação e todas as fontes', async (t) => {
    const { main } = await seedGroup(t);
    await save(1, {
      summary: 'Original',
      opensAt: '2026-01-01',
      deadline: '2999-01-01',
      deadlineEvidence: 'até 2999-01-01',
      countries: ['IT'],
    });
    await save(
      2,
      { publicationKind: 'retificacao', summary: 'Prorrogação', deadline: '2999-02-01', deadlineEvidence: '01/02/2999' },
      'sinter',
    );

    const rows = await db.select().from(oportunidadesAi);

    assert.equal(rows.length, 1);
    const [row] = rows;
    assert.deepEqual(
      {
        id: row!.id,
        summary: row!.summary,
        opensAt: row!.opensAt,
        deadline: row!.deadline,
        deadlineEvidence: row!.deadlineEvidence,
        countries: row!.countries,
        status: row!.status,
      },
      {
        id: main,
        summary: 'Original',
        opensAt: '2026-01-01',
        deadline: '2999-02-01',
        deadlineEvidence: '01/02/2999',
        countries: ['IT'],
        status: 'aberta',
      },
    );
    assert.deepEqual(row!.sources, [
      { tipo: 'publicacao', titulo: post(1).title.rendered, url: post(1).link, texto_disponivel: true },
      { tipo: 'retificacao', titulo: 'Retificação', url: post(2).link, texto_disponivel: true },
      { tipo: 'edital', titulo: 'Anexo', url: GONE, texto_disponivel: false },
      { tipo: 'edital', titulo: 'Edital', url: EDITAL, texto_disponivel: true },
    ]);
  });

  test('editais_ia traz só o texto disponível das oportunidades que estão no ouro', async (t) => {
    const { main } = await seedGroup(t);

    const rows = await db.select().from(editaisAi);

    assert.deepEqual(
      rows.map(({ opportunityId, title, url, text }) => ({ opportunityId, title, url, text })),
      [{ opportunityId: main, title: 'Edital', url: EDITAL, text: 'Texto do edital' }],
    );

    await save(1, { publicationKind: 'noticia', kind: null });
    assert.deepEqual(await db.select().from(editaisAi), []);
  });

  test('universidades_ia mostra os convênios', async () => {
    await db.insert(universidadesConvenios).values({
      institution: 'Universidade X',
      country: 'IT',
      continent: 'europa',
      acceptsExchange: true,
    });

    const rows = await db.select().from(universidadesAi);

    assert.equal(rows[0]?.institution, 'Universidade X');
    assert.equal(rows[0]?.country, 'IT');
  });
});

describe('views para a IA', () => {
  async function asReadOnlyRole(query: SQL) {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`set local role sia_leitura`);
      return await tx.execute(query);
    });
  }

  test('toda view e coluna tem descrição, e o papel só de leitura lê as três', async () => {
    for (const view of ['oportunidades_ia', 'editais_ia', 'universidades_ia']) {
      const result = await db.execute<{ coluna: string; descricao: string | null }>(sql`
        select a.attname as coluna, col_description(a.attrelid, a.attnum) as descricao
        from pg_attribute a
        where a.attrelid = ${view}::regclass and a.attnum > 0 and not a.attisdropped
      `);
      assert.deepEqual(result.rows.filter((row) => !row.descricao), [], view);
      const described = await db.execute<{ descricao: string | null }>(
        sql`select obj_description(${view}::regclass, 'pg_class') as descricao`,
      );
      assert.ok(described.rows[0]?.descricao, view);
      await asReadOnlyRole(sql.raw(`select * from ${view}`));
    }
    await assert.rejects(asReadOnlyRole(sql`select 1 from universidades_convenios`), (error: Error) =>
      /permission denied/.test(String(error.cause)),
    );
  });
});
