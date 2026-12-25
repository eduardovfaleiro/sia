import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { desc, eq, sql } from 'drizzle-orm';
import { runReprocessing } from '../../../src/modules/oportunidades/oportunidades.reprocessing.ts';
import {
  oportunidades,
  oportunidadesRaw,
  oportunidadesReprocessings,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

function forbidNetwork(t: TestContext) {
  t.mock.method(globalThis, 'fetch', () => {
    throw new Error('o reprocessamento não deveria acessar a rede');
  });
}

async function findOportunidade(wpId: number) {
  const [row] = await db.select().from(oportunidades).where(eq(oportunidades.id, await idOf(wpId)));
  return row;
}

async function lastReprocessing() {
  const [row] = await db.select().from(oportunidadesReprocessings).orderBy(desc(oportunidadesReprocessings.id)).limit(1);
  return row;
}

describe('runReprocessing', () => {
  test('reconstrói a camada limpa apagada a partir do bruto, sem acessar a rede', async (t) => {
    await ingestWith(t, {
      pages: [[makeWordPressPost({ id: 1, title: { rendered: 'Bolsa &#8211; Alemanha' } }), makeWordPressPost({ id: 2 })]],
    });
    await db.delete(oportunidades);
    forbidNetwork(t);

    const summary = await runReprocessing();

    assert.deepEqual(summary, { read: 2, recreated: 2, changed: 0, unchanged: 0 });
    assert.equal((await findOportunidade(1))?.title, 'Bolsa – Alemanha');
    assert.ok(await findOportunidade(2));
  });

  test('corrige uma linha que diverge do bruto e não toca nas que estão certas', async (t) => {
    await ingestWith(t, {
      pages: [[makeWordPressPost({ id: 1, title: { rendered: 'Título original' } }), makeWordPressPost({ id: 2 })]],
    });
    await db.update(oportunidades).set({ title: 'Título estragado' }).where(eq(oportunidades.id, await idOf(1)));
    const untouchedBefore = await findOportunidade(2);
    forbidNetwork(t);

    const summary = await runReprocessing();

    assert.deepEqual(summary, { read: 2, recreated: 0, changed: 1, unchanged: 1 });
    assert.equal((await findOportunidade(1))?.title, 'Título original');
    assert.deepEqual(await findOportunidade(2), untouchedBefore);
  });

  test('preenche o texto para a IA de uma linha gravada antes de ele existir', async (t) => {
    await ingestWith(t, {
      pages: [[makeWordPressPost({ id: 1, content: { rendered: '<p>Veja o <a href="https://x.org/edital">edital</a></p>' } })]],
    });
    await db.update(oportunidades).set({ contentText: '' }).where(eq(oportunidades.id, await idOf(1)));
    forbidNetwork(t);

    const summary = await runReprocessing();

    assert.deepEqual(summary, { read: 1, recreated: 0, changed: 1, unchanged: 0 });
    assert.equal((await findOportunidade(1))?.contentText, 'Veja o [edital](https://x.org/edital)');
  });

  test('um post removido continua removido', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })]] });
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });
    await db.update(oportunidades).set({ title: 'Título estragado' }).where(eq(oportunidades.id, await idOf(2)));
    forbidNetwork(t);

    await runReprocessing();

    const removed = await findOportunidade(2);
    assert.notEqual(removed?.removedAt, null);
    assert.equal(removed?.title, '[Alemanha] International Student Week in Ilmenau 2027');
  });

  describe('registro', () => {
    test('registra a execução bem-sucedida com as contagens', async (t) => {
      await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })]] });
      await db.delete(oportunidades).where(eq(oportunidades.id, await idOf(1)));
      forbidNetwork(t);

      await runReprocessing();

      const run = await lastReprocessing();
      assert.equal(run?.status, 'sucesso');
      assert.ok(run?.finishedAt);
      assert.equal(run?.error, null);
      assert.deepEqual(
        { read: run?.read, recreated: run?.recreated, changed: run?.changed, unchanged: run?.unchanged },
        { read: 2, recreated: 1, changed: 0, unchanged: 1 },
      );
    });

    test('um payload que o transform rejeita desfaz tudo e registra a falha com o post', async (t) => {
      await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })]] });
      await db.delete(oportunidades);
      await db
        .update(oportunidadesRaw)
        .set({ payload: sql`jsonb_set(${oportunidadesRaw.payload}, '{date_gmt}', '"data-invalida"')` })
        .where(eq(oportunidadesRaw.wpId, 2));
      forbidNetwork(t);

      await assert.rejects(runReprocessing(), /post 2/);

      assert.equal((await db.select().from(oportunidades)).length, 0);
      const run = await lastReprocessing();
      assert.equal(run?.status, 'falha');
      assert.match(run?.error ?? '', /post 2/);
    });
  });
});
