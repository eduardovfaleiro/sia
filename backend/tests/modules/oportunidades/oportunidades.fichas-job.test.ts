import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { relinkPublications, runExtraction } from '../../../src/modules/oportunidades/oportunidades.fichas-job.ts';
import { findPendingFichas, saveFicha } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import { oportunidades, oportunidadesDetails } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import type { AiClient, AiMessage } from '../../../src/shared/ai-client.ts';
import { db } from '../../../src/shared/db.ts';
import { ExternalHttpError } from '../../../src/shared/external-http.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const OPENING_LINK = 'https://oportunidadesinternacionais.ufsc.br/2026/01/01/bolsa/';

const post = (id: number, title: string, content = '<p>Texto</p>') =>
  makeWordPressPost({
    id,
    date_gmt: `2026-0${id}-01T10:00:00`,
    link: id === 1 ? OPENING_LINK : `https://oportunidadesinternacionais.ufsc.br/?p=${id}`,
    title: { rendered: title },
    content: { rendered: content },
  });

const seed = (t: TestContext) =>
  ingestWith(t, {
    pages: [[post(1, 'Bolsa na Alemanha'), post(2, 'Retificação do prazo', `<a href="${OPENING_LINK}">edital</a>`), post(3, 'Curso de inglês')]],
  });

const usage = { inputTokens: 10, outputTokens: 5, cachedInputTokens: 0 };

function fakeClient(answer: (content: string) => string | Error) {
  const calls: AiMessage[][] = [];
  const client: AiClient = {
    async complete(messages) {
      calls.push(messages);
      const result = answer(messages[1]!.content);
      if (result instanceof Error) throw result;
      return { text: result, usage };
    },
  };
  return { client, calls };
}

const answerByTitle = (content: string) =>
  JSON.stringify(makeFicha({ publicationKind: content.includes('Retificação') ? 'retificacao' : 'abertura' }));

const principals = async () =>
  (await db.select({ principalId: oportunidades.principalId }).from(oportunidades).orderBy(oportunidades.id)).map(
    (row) => row.principalId,
  );

const run = (client: AiClient, limit = 10) => runExtraction({ client, model: 'modelo-teste', limit, concurrency: 3 });

describe('relinkPublications', () => {
  test('liga a retificação à abertura pelo link no texto, e sem ficha v2 não liga', async (t) => {
    await seed(t);
    await relinkPublications();
    assert.deepEqual(await principals(), [null, null, null]);

    for (const pending of await findPendingFichas('v2', 10)) {
      const ficha = makeFicha({ publicationKind: pending.title.startsWith('Retificação') ? 'retificacao' : 'abertura' });
      await saveFicha(pending.id, ficha, { model: 'm', version: 'v2', rawHash: pending.rawHash, sourcesHash: pending.sourcesHash });
    }
    await relinkPublications();

    assert.deepEqual(await principals(), [null, await idOf(1), null]);
  });
});

describe('runExtraction', () => {
  test('grava as fichas, liga as publicações e devolve o resumo', async (t) => {
    await seed(t);
    const { client } = fakeClient(answerByTitle);

    const summary = await run(client);

    assert.deepEqual(summary, { saved: 3, failed: 0, pending: 0, usage: { inputTokens: 30, outputTokens: 15, cachedInputTokens: 0 } });
    const rows = await db.select().from(oportunidadesDetails);
    assert.ok(rows.every((row) => row.model === 'modelo-teste' && row.schemaVersion === 'v2' && row.sourcesHash));
    assert.deepEqual(await principals(), [null, await idOf(1), null]);
  });

  test('respeita o limite e conta o que ficou pendente', async (t) => {
    await seed(t);
    const { client, calls } = fakeClient(answerByTitle);

    const summary = await run(client, 1);

    assert.equal(calls.length, 1);
    assert.deepEqual([summary.saved, summary.pending], [1, 2]);
  });

  test('o erro numa publicação não para as outras', async (t) => {
    await seed(t);
    t.mock.method(console, 'warn', () => {});
    const { client } = fakeClient((content) => {
      if (content.includes('Curso de inglês')) return new Error('A resposta da IA foi cortada');
      if (content.includes('Bolsa na Alemanha')) return 'não é json';
      return answerByTitle(content);
    });

    const summary = await run(client);

    assert.deepEqual([summary.saved, summary.failed, summary.pending], [1, 2, 2]);
    assert.equal(summary.usage.inputTokens, 30);
  });

  for (const status of [401, 402, 403]) {
    test(`HTTP ${status} para tudo na hora`, async (t) => {
      await seed(t);
      const { client, calls } = fakeClient(() => new ExternalHttpError(status, 'https://ia.example.org'));

      await assert.rejects(
        runExtraction({ client, model: 'm', limit: 10, concurrency: 1 }),
        (error) => error instanceof ExternalHttpError && error.status === status,
      );
      assert.equal(calls.length, 1);
    });
  }
});
