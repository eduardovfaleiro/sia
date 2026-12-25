import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { ExternalHttpError, ExternalRedirectError, fetchExternal, isTransientError } from '../../src/shared/external-http.ts';
import { settleWithFakeClock } from '../support/fake-clock.ts';

const URL_UNDER_TEST = 'https://exemplo.ufsc.br/arquivo';

function setup(t: TestContext, ...replies: Array<() => Response>) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const warn = t.mock.method(console, 'warn', () => {});
  let call = 0;
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => replies[Math.min(call++, replies.length - 1)]!());
  return { fetchMock, warnings: () => warn.mock.calls.map((c) => String(c.arguments[0])) };
}

const ok = (body = 'conteúdo') => () => new Response(body);
const status = (code: number, headers?: Record<string, string>) => () => new Response(null, { status: code, headers });
const redirect = (to: string) => status(302, { Location: to });
const brokenBody = (error: Error) => () =>
  new Response(new ReadableStream({ start: (controller) => controller.error(error) }));
const readText = (response: Response) => response.text();
const onlyUfsc = (url: URL) => url.hostname.endsWith('.ufsc.br');

describe('fetchExternal', () => {
  test('devolve a resposta com sucesso', async (t) => {
    setup(t, ok('oi'));

    const response = await fetchExternal(URL_UNDER_TEST);

    assert.equal(await response.text(), 'oi');
  });

  test('tenta de novo um 503 e avisa no log', async (t) => {
    const { fetchMock, warnings } = setup(t, status(503), ok('oi'));

    const text = await settleWithFakeClock(t, fetchExternal(URL_UNDER_TEST, { read: readText }));

    assert.equal(text, 'oi');
    assert.equal(fetchMock.mock.callCount(), 2);
    assert.match(warnings()[0] ?? '', /^Tentativa 1 de 3 falhou \(HTTP 503\) em .*\/arquivo; tentando de novo em \d,\d s\.$/);
  });

  test('obedece o Retry-After de um 429', async (t) => {
    const { warnings } = setup(t, status(429, { 'Retry-After': '7' }), ok());

    await settleWithFakeClock(t, fetchExternal(URL_UNDER_TEST));

    assert.match(warnings()[0] ?? '', /HTTP 429.*7,0 s/);
  });

  for (const [name, error] of [
    ['queda de rede', new TypeError('terminated')],
    ['timeout', new DOMException('demorou demais', 'TimeoutError')],
  ] as const) {
    test(`tenta de novo uma falha durante a leitura do corpo: ${name}`, async (t) => {
      const { fetchMock } = setup(t, brokenBody(error), ok('oi'));

      const text = await settleWithFakeClock(t, fetchExternal(URL_UNDER_TEST, { read: readText }));

      assert.equal(text, 'oi');
      assert.equal(fetchMock.mock.callCount(), 2);
    });
  }

  test('não repete um 404 e informa o status', async (t) => {
    const { fetchMock } = setup(t, status(404));

    await assert.rejects(settleWithFakeClock(t, fetchExternal(URL_UNDER_TEST)), (error) => {
      assert.ok(error instanceof ExternalHttpError);
      assert.equal(error.status, 404);
      assert.equal(isTransientError(error), false);
      assert.match(error.message, /HTTP 404/);
      return true;
    });
    assert.equal(fetchMock.mock.callCount(), 1);
  });

  test('desiste depois de 3 tentativas com um erro passageiro', async (t) => {
    const { fetchMock } = setup(t, status(500));

    await assert.rejects(settleWithFakeClock(t, fetchExternal(URL_UNDER_TEST)), (error) => {
      assert.ok(error instanceof ExternalHttpError);
      assert.equal(isTransientError(error), true);
      return true;
    });
    assert.equal(fetchMock.mock.callCount(), 3);
  });

  test('segue um redirecionamento para um endereço permitido', async (t) => {
    const { fetchMock } = setup(t, redirect('https://outro.ufsc.br/b'), ok('oi'));

    const text = await fetchExternal(URL_UNDER_TEST, { read: readText, isAllowedUrl: onlyUfsc });

    assert.equal(text, 'oi');
    assert.equal(String(fetchMock.mock.calls[1]?.arguments[0]), 'https://outro.ufsc.br/b');
  });

  test('não chega a pedir um endereço proibido no redirecionamento', async (t) => {
    const { fetchMock } = setup(t, redirect('http://169.254.169.254/segredo'), ok());

    await assert.rejects(fetchExternal(URL_UNDER_TEST, { isAllowedUrl: onlyUfsc }), ExternalRedirectError);
    assert.equal(fetchMock.mock.callCount(), 1);
  });

  test('desiste de um redirecionamento em círculo', async (t) => {
    const { fetchMock } = setup(t, redirect(URL_UNDER_TEST));

    await assert.rejects(fetchExternal(URL_UNDER_TEST, { isAllowedUrl: onlyUfsc }), ExternalRedirectError);
    assert.equal(fetchMock.mock.callCount(), 6);
  });
});
