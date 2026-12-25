import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { fetchConveniosPages } from '../../../src/modules/universidades/universidades.source.ts';
import { settleWithFakeClock } from '../../support/fake-clock.ts';

const SLUGS = ['africa', 'america-central', 'america-do-norte', 'america-do-sul', 'asia', 'europa', 'oceania'];

const urlOf = (slug: string) => `https://sinter.ufsc.br/instituicoes-conveniadas/${slug}/?lang=pt`;

function mockSinter(t: TestContext, respond: (url: string) => Response = (url) => new Response(`html de ${url}`)) {
  return t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) =>
    respond(String(input instanceof Request ? input.url : input)),
  );
}

function useFakeClock(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'warn', () => {});
}

describe('fetchConveniosPages', () => {
  test('baixa as 7 páginas e devolve o HTML de cada continente', async (t) => {
    mockSinter(t);

    const pages = await fetchConveniosPages();

    assert.deepEqual(pages, SLUGS.map((continent) => ({ continent, html: `html de ${urlOf(continent)}` })));
  });

  test('tenta de novo uma resposta 503', async (t) => {
    useFakeClock(t);
    const fetchMock = mockSinter(t);
    fetchMock.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));

    const pages = await settleWithFakeClock(t, fetchConveniosPages());

    assert.equal(pages.length, 7);
    assert.equal(fetchMock.mock.callCount(), 8);
  });

  test('falha tudo quando uma página falha', async (t) => {
    useFakeClock(t);
    mockSinter(t, (url) => new Response('ok', { status: url === urlOf('asia') ? 404 : 200 }));

    await assert.rejects(settleWithFakeClock(t, fetchConveniosPages()), /HTTP 404.*asia/);
  });
});
