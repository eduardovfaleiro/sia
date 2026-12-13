import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test, type TestContext } from 'node:test';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { runIngestion } from '../../../src/modules/oportunidades/oportunidades.ingestion.ts';
import {
  oportunidades,
  oportunidadesIngestions,
  oportunidadesRaw,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { config } from '../../../src/shared/config.ts';
import { checkConnection, closeConnection, db } from '../../../src/shared/db.ts';
import { makeWordPressPost, mockWordPress } from './oportunidades.fixtures.ts';

before(async () => {
  if (!config.databaseUrl.endsWith('/sia_test')) {
    throw new Error(`Os testes só rodam no banco sia_test, não em ${config.databaseUrl}. Use npm test.`);
  }
  await checkConnection().catch((error: unknown) => {
    throw new Error('Banco de teste fora do ar: rode npm run db:up', { cause: error });
  });
  await migrate(db, { migrationsFolder: join(import.meta.dirname, '../../../drizzle') });
});

beforeEach(async () => {
  await db.execute(sql`truncate oportunidades_ingestoes, oportunidades_bruto, oportunidades restart identity cascade`);
});

after(closeConnection);

async function lastIngestion() {
  const [ingestion] = await db.select().from(oportunidadesIngestions).orderBy(sql`${oportunidadesIngestions.id} desc`).limit(1);
  return ingestion;
}

async function ingestWith(t: TestContext, wordPress: Parameters<typeof mockWordPress>[1]) {
  const fetchMock = mockWordPress(t, wordPress);
  try {
    await runIngestion();
  } finally {
    fetchMock.mock.restore();
  }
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
    mockWordPress(t, { pages: [[makeWordPressPost()]], postsStatus: 500 });

    await assert.rejects(runIngestion(), /HTTP 500/);

    const [ingestion] = await db.select().from(oportunidadesIngestions);
    assert.equal(ingestion?.status, 'falha');
    assert.match(ingestion?.error ?? '', /HTTP 500/);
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
      assert.equal(oportunidade?.id, 10);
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

      const clean = await db.select().from(oportunidades).orderBy(oportunidades.id);
      assert.deepEqual(clean.map((o) => o.id), [10, 11]);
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
      assert.equal(added?.id, 12);

      const raw = await db.select().from(oportunidadesRaw).orderBy(oportunidadesRaw.wpId);
      assert.deepEqual(raw.map((r) => r.ingestionId === ingestion?.id), [true, false, true]);
    });
  });

  describe('remoções', () => {
    const post = (id: number) => makeWordPressPost({ id });
    const removedIds = async () =>
      (await db.select().from(oportunidades).orderBy(oportunidades.id)).filter((o) => o.removedAt !== null).map((o) => o.id);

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
      const [oportunidade] = await db.select().from(oportunidades).where(sql`${oportunidades.id} = 10`);
      assert.equal(oportunidade?.title, 'Prazo prorrogado: 15 de dezembro');
    });
  });
});
