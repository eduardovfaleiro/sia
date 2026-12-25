import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { runIngestion } from '../../../src/modules/oportunidades/oportunidades.ingestion.ts';
import {
  oportunidades,
  oportunidadesIngestions,
  oportunidadesRaw,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost, mockWordPress } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

async function lastIngestion() {
  const [ingestion] = await db.select().from(oportunidadesIngestions).orderBy(sql`${oportunidadesIngestions.id} desc`).limit(1);
  return ingestion;
}

async function cleanWithWpId() {
  return await db
    .select({ source: oportunidadesRaw.source, wpId: oportunidadesRaw.wpId, removedAt: oportunidades.removedAt })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .orderBy(oportunidadesRaw.source, oportunidadesRaw.wpId);
}

describe('runIngestion', () => {
  test('registra uma execução bem-sucedida com o total de posts recebidos', async (t) => {
    mockWordPress(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })], [makeWordPressPost({ id: 3 })]] });

    await runIngestion();

    const ingestions = await db.select().from(oportunidadesIngestions);
    assert.equal(ingestions.length, 1);
    const [ingestion] = ingestions;
    assert.equal(ingestion?.status, 'sucesso');
    assert.equal(ingestion?.received, 3);
    assert.ok(ingestion?.finishedAt, 'finalizada_em deveria estar preenchida');
    assert.equal(ingestion?.error, null);
  });

  test('registra a falha com a mensagem de erro e repassa o erro', async (t) => {
    mockWordPress(t, { pages: [[makeWordPressPost()]], postsStatus: 404 });

    await assert.rejects(runIngestion(), /HTTP 404/);

    const [ingestion] = await db.select().from(oportunidadesIngestions);
    assert.equal(ingestion?.status, 'falha');
    assert.match(ingestion?.error ?? '', /HTTP 404/);
    assert.ok(ingestion?.finishedAt, 'finalizada_em deveria estar preenchida');
  });

  describe('gravação dos dados', () => {
    test('grava cada post no bruto, com o JSON inteiro e a execução que o trouxe', async (t) => {
      const post = { ...makeWordPressPost({ id: 10 }), excerpt: { rendered: '<p>Resumo</p>' } };
      mockWordPress(t, { pages: [[post, makeWordPressPost({ id: 11 })]] });

      await runIngestion();

      const [ingestion] = await db.select().from(oportunidadesIngestions);
      const raw = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId);
      assert.deepEqual(raw.map((r) => r.wpId), [10, 11]);
      assert.deepEqual(raw[0]?.payload, post);
      assert.equal(raw[0]?.ingestionId, ingestion?.id);
      assert.ok(raw[0]?.hash, 'o hash deveria estar preenchido');
    });

    test('grava a versão limpa de cada post', async (t) => {
      mockWordPress(t, {
        pages: [[makeWordPressPost({ id: 10, title: { rendered: 'Edital &#8211; Alemanha' }, date_gmt: '2026-11-23T14:27:11' })]],
      });

      await runIngestion();

      const [oportunidade] = await db.select().from(oportunidades);
      assert.equal(oportunidade?.id, await idOf(10));
      assert.equal(oportunidade?.title, 'Edital – Alemanha');
      assert.equal(oportunidade?.publishedAt.toISOString(), '2026-11-23T14:27:11.000Z');
      assert.equal(oportunidade?.removedAt, null);
    });

    test('rodar de novo não duplica e grava o conteúdo mais recente', async (t) => {
      const first = mockWordPress(t, { pages: [[makeWordPressPost({ id: 10, title: { rendered: 'Prazo: 1º de dezembro' } })]] });
      await runIngestion();
      first.mock.restore();

      mockWordPress(t, { pages: [[makeWordPressPost({ id: 10, title: { rendered: 'Prazo prorrogado: 15 de dezembro' } })]] });
      await runIngestion();

      const ingestions = await db.select().from(oportunidadesIngestions).orderBy(oportunidadesIngestions.id);
      const raw = await db.select().from(oportunidadesRaw);
      const clean = await db.select().from(oportunidades);
      assert.equal(raw.length, 1);
      assert.equal(clean.length, 1);
      assert.equal(clean[0]?.title, 'Prazo prorrogado: 15 de dezembro');
      assert.equal(raw[0]?.ingestionId, ingestions[1]?.id);
    });

    test('um post repetido entre páginas é gravado uma vez só', async (t) => {
      mockWordPress(t, { pages: [[makeWordPressPost({ id: 10 }), makeWordPressPost({ id: 11 })], [makeWordPressPost({ id: 11 })]] });

      await runIngestion();

      assert.deepEqual((await cleanWithWpId()).map((o) => o.wpId), [10, 11]);
    });
  });

  describe('detecção de mudanças', () => {
    test('na primeira execução, todos os posts contam como novos', async (t) => {
      mockWordPress(t, { pages: [[makeWordPressPost({ id: 10 }), makeWordPressPost({ id: 11 })]] });

      await runIngestion();

      const ingestion = await lastIngestion();
      assert.deepEqual(
        { inserted: ingestion?.inserted, updated: ingestion?.updated, unchanged: ingestion?.unchanged },
        { inserted: 2, updated: 0, unchanged: 0 },
      );
    });

    test('sem mudanças no site, conta tudo como inalterado e não regrava nada', async (t) => {
      const posts = [makeWordPressPost({ id: 10 }), makeWordPressPost({ id: 11 })];
      const first = mockWordPress(t, { pages: [posts] });
      await runIngestion();
      first.mock.restore();
      const rawBefore = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId);
      const cleanBefore = await db.select().from(oportunidades).orderBy(oportunidades.id);

      mockWordPress(t, { pages: [posts] });
      await runIngestion();

      const ingestion = await lastIngestion();
      assert.deepEqual(
        { inserted: ingestion?.inserted, updated: ingestion?.updated, unchanged: ingestion?.unchanged },
        { inserted: 0, updated: 0, unchanged: 2 },
      );
      assert.deepEqual(await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId), rawBefore);
      assert.deepEqual(await db.select().from(oportunidades).orderBy(oportunidades.id), cleanBefore);
    });

    test('separa novos, atualizados e inalterados, e só marca atualizado_em no que mudou', async (t) => {
      const first = mockWordPress(t, {
        pages: [[makeWordPressPost({ id: 10, title: { rendered: 'Prazo: 1º de dezembro' } }), makeWordPressPost({ id: 11 })]],
      });
      await runIngestion();
      first.mock.restore();

      mockWordPress(t, {
        pages: [
          [
            makeWordPressPost({ id: 10, title: { rendered: 'Prazo prorrogado: 15 de dezembro' } }),
            makeWordPressPost({ id: 11 }),
            makeWordPressPost({ id: 12 }),
          ],
        ],
      });
      await runIngestion();

      const ingestion = await lastIngestion();
      assert.deepEqual(
        { inserted: ingestion?.inserted, updated: ingestion?.updated, unchanged: ingestion?.unchanged },
        { inserted: 1, updated: 1, unchanged: 1 },
      );

      const clean = await db.select().from(oportunidades).orderBy(oportunidades.id);
      const [changed, same, added] = clean;
      assert.equal(changed?.title, 'Prazo prorrogado: 15 de dezembro');
      assert.ok(changed && changed.updatedAt > changed.createdAt, 'o post alterado deveria ter atualizado_em novo');
      assert.ok(same && same.updatedAt.getTime() === same.createdAt.getTime(), 'o post igual não deveria mudar');
      assert.equal(added?.id, await idOf(12));

      const raw = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId);
      assert.deepEqual(raw.map((r) => r.ingestionId === ingestion?.id), [true, false, true]);
    });
  });

  describe('remoções', () => {
    const post = (id: number) => makeWordPressPost({ id });
    const removedIds = async () => (await cleanWithWpId()).filter((o) => o.removedAt !== null).map((o) => o.wpId);

    test('marca como removido o post que sumiu do site', async (t) => {
      await ingestWith(t, { pages: [[post(10), post(11)]] });
      await ingestWith(t, { pages: [[post(10)]] });

      assert.deepEqual(await removedIds(), [11]);
      const ingestion = await lastIngestion();
      assert.equal(ingestion?.removed, 1);
      assert.equal(ingestion?.complete, true);
    });

    test('um post removido não é contado de novo nas execuções seguintes', async (t) => {
      await ingestWith(t, { pages: [[post(10), post(11)]] });
      await ingestWith(t, { pages: [[post(10)]] });
      await ingestWith(t, { pages: [[post(10)]] });

      assert.equal((await lastIngestion())?.removed, 0);
      assert.deepEqual(await removedIds(), [11]);
    });

    test('post que reaparece volta a ficar vigente e conta como atualizado', async (t) => {
      await ingestWith(t, { pages: [[post(10), post(11)]] });
      await ingestWith(t, { pages: [[post(10)]] });
      await ingestWith(t, { pages: [[post(10), post(11)]] });

      assert.deepEqual(await removedIds(), []);
      const ingestion = await lastIngestion();
      assert.deepEqual(
        { inserted: ingestion?.inserted, updated: ingestion?.updated, unchanged: ingestion?.unchanged },
        { inserted: 0, updated: 1, unchanged: 1 },
      );
    });

    test('coleta incompleta grava o que veio, mas não marca remoções', async (t) => {
      await ingestWith(t, { pages: [[post(10), post(11)]] });
      await ingestWith(t, { pages: [[post(10)]], reportedTotal: 2 });

      assert.deepEqual(await removedIds(), []);
      const ingestion = await lastIngestion();
      assert.equal(ingestion?.status, 'sucesso');
      assert.equal(ingestion?.complete, false);
      assert.equal(ingestion?.removed, 0);
    });

    test('coleta vazia falha e não remove nada', async (t) => {
      await ingestWith(t, { pages: [[post(10), post(11)]] });

      await assert.rejects(ingestWith(t, { pages: [[]] }), /Coleta vazia/);

      assert.deepEqual(await removedIds(), []);
      assert.equal((await lastIngestion())?.status, 'falha');
    });
  });

  describe('transação', () => {
    test('uma falha no meio da gravação desfaz tudo, e a próxima execução corrige', async (t) => {
      const original = makeWordPressPost({ id: 10, title: { rendered: 'Prazo: 1º de dezembro' } });
      const changed = makeWordPressPost({ id: 10, title: { rendered: 'Prazo prorrogado: 15 de dezembro' } });
      const broken = makeWordPressPost({ id: 12, date_gmt: 'data-invalida' });

      await ingestWith(t, { pages: [[original, makeWordPressPost({ id: 11 })]] });
      const rawBefore = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId);

      await assert.rejects(ingestWith(t, { pages: [[changed, makeWordPressPost({ id: 11 }), broken]] }));

      assert.deepEqual(await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId), rawBefore);
      assert.equal((await lastIngestion())?.status, 'falha');

      await ingestWith(t, { pages: [[changed, makeWordPressPost({ id: 11 })]] });
      const [oportunidade] = await db.select().from(oportunidades).where(eq(oportunidades.id, await idOf(10)));
      assert.equal(oportunidade?.title, 'Prazo prorrogado: 15 de dezembro');
    });
  });
});

describe('runIngestion com a SINTER', () => {
  const post = (id: number) => makeWordPressPost({ id });
  const summaryOf = (rows: Awaited<ReturnType<typeof cleanWithWpId>>) =>
    rows.map((row) => `${row.source}:${row.wpId}${row.removedAt ? ':removida' : ''}`);

  test('dá um id interno a partir de 10001 e guarda a origem e o número do post nela', async (t) => {
    await ingestWith(t, { pages: [[post(10)]], sinter: { posts: [[post(10)]], pages: [post(7139)] } });

    const raw = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.id);
    assert.deepEqual(
      raw.map(({ id, source, wpId }) => ({ id, source, wpId })),
      [
        { id: 10001, source: 'oportunidades', wpId: 10 },
        { id: 10002, source: 'sinter', wpId: 10 },
        { id: 10003, source: 'sinter', wpId: 7139 },
      ],
    );
    assert.equal((await lastIngestion())?.received, 3);
  });

  test('o mesmo número nas duas origens são publicações diferentes, e rodar de novo não muda nada', async (t) => {
    const wordPress = { pages: [[post(10)]], sinter: { posts: [[post(10)]] } };
    await ingestWith(t, wordPress);
    const before = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.id);

    await ingestWith(t, wordPress);

    assert.deepEqual(await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.id), before);
    assert.equal((await lastIngestion())?.unchanged, 2);
  });

  test('se uma fonte falha, nada é gravado e a execução fica como falha', async (t) => {
    mockWordPress(t, { pages: [[post(10)]], sinter: { posts: [[post(20)]], postsStatus: 404 } });

    await assert.rejects(runIngestion(), /HTTP 404 em https:\/\/sinter/);

    assert.equal((await db.select().from(oportunidadesRaw)).length, 0);
    assert.equal((await lastIngestion())?.status, 'falha');
  });

  test('marca a remoção só na origem de onde o post sumiu', async (t) => {
    await ingestWith(t, { pages: [[post(10), post(11)]], sinter: { posts: [[post(10), post(11)]] } });
    await ingestWith(t, { pages: [[post(10), post(11)]], sinter: { posts: [[post(10)]] } });

    assert.deepEqual(summaryOf(await cleanWithWpId()), [
      'oportunidades:10',
      'oportunidades:11',
      'sinter:10',
      'sinter:11:removida',
    ]);
    assert.equal((await lastIngestion())?.removed, 1);
  });

  test('com uma fonte incompleta, nenhuma remoção é marcada', async (t) => {
    await ingestWith(t, { pages: [[post(10), post(11)]], sinter: { posts: [[post(20), post(21)]] } });
    await ingestWith(t, { pages: [[post(10)]], sinter: { posts: [[post(20)]], reportedTotal: 2 } });

    assert.equal((await cleanWithWpId()).filter((row) => row.removedAt).length, 0);
    assert.equal((await lastIngestion())?.complete, false);
  });

  test('falha quando uma fonte com publicações vigentes volta vazia', async (t) => {
    await ingestWith(t, { pages: [[post(10)]], sinter: { posts: [[post(20)]] } });

    await assert.rejects(ingestWith(t, { pages: [[post(10), post(11)]] }), /Coleta vazia.*sinter/);

    assert.deepEqual(summaryOf(await cleanWithWpId()), ['oportunidades:10', 'sinter:20']);
    assert.equal((await lastIngestion())?.status, 'falha');
  });

  test('uma fonte sem publicações vigentes pode voltar vazia', async (t) => {
    await ingestWith(t, { sinter: { posts: [[post(20)]] } });

    assert.deepEqual(summaryOf(await cleanWithWpId()), ['sinter:20']);
  });
});
