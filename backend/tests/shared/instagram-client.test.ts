import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { createInstagramClient, InstagramRejectedError } from '../../src/shared/instagram-client.ts';
import { settleWithFakeClock } from '../support/fake-clock.ts';

const TOKEN = 'token-segredo';
const config = { token: TOKEN, accountId: '123' };
const post = { kind: 'post' as const, imageUrl: 'https://sia.exemplo/oportunidades/1/instagram.jpg', caption: 'Legenda' };

function mockFetch(t: TestContext, ...responses: (Response | Error)[]) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'warn', () => {});
  return t.mock.method(globalThis, 'fetch', async () => {
    const next = responses.shift();
    if (!next) throw new Error('pedido inesperado');
    if (next instanceof Error) throw next;
    return next;
  });
}

const failure = (promise: Promise<unknown>): Promise<Error> =>
  promise.then(
    () => assert.fail('deveria falhar'),
    (error: Error) => error,
  );

const rejection = () => Response.json({ error: { message: 'Invalid image', code: 36003 } }, { status: 400 });

describe('createInstagramClient', () => {
  test('prepara a imagem e só devolve quando o Instagram terminou de processar', async (t) => {
    const fetch = mockFetch(
      t,
      Response.json({ id: 'recipiente' }),
      Response.json({ status_code: 'IN_PROGRESS' }),
      Response.json({ status_code: 'FINISHED' }),
    );

    assert.equal(await settleWithFakeClock(t, createInstagramClient(config).prepare(post)), 'recipiente');

    const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [string, RequestInit];
    assert.match(url, /^https:\/\/graph\.facebook\.com\/v[\d.]+\/123\/media$/);
    assert.equal(new Headers(init.headers).get('Authorization'), `Bearer ${TOKEN}`);
    assert.deepEqual(JSON.parse(init.body as string), { image_url: post.imageUrl, caption: post.caption });
    assert.equal(fetch.mock.callCount(), 3);
  });

  test('o story vai sem legenda e marcado como story', async (t) => {
    const fetch = mockFetch(t, Response.json({ id: 'recipiente' }), Response.json({ status_code: 'FINISHED' }));
    await createInstagramClient(config).prepare({ kind: 'story', imageUrl: post.imageUrl });
    const [, init] = fetch.mock.calls[0]!.arguments as unknown as [string, RequestInit];
    assert.deepEqual(JSON.parse(init.body as string), { image_url: post.imageUrl, media_type: 'STORIES' });
  });

  test('falha quando o Instagram não consegue processar a imagem', async (t) => {
    mockFetch(t, Response.json({ id: 'recipiente' }), Response.json({ status_code: 'ERROR' }));
    const error = await failure(settleWithFakeClock(t, createInstagramClient(config).prepare(post)));
    assert.match(error.message, /processar/);
  });

  test('publica e devolve o id da mídia', async (t) => {
    const fetch = mockFetch(t, Response.json({ id: 'midia' }));
    assert.equal(await createInstagramClient(config).publish('recipiente'), 'midia');
    const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [string, RequestInit];
    assert.match(url, /\/123\/media_publish$/);
    assert.deepEqual(JSON.parse(init.body as string), { creation_id: 'recipiente' });
  });

  test('nunca repete a publicação sozinho, porque a primeira pode ter dado certo', async (t) => {
    const fetch = mockFetch(t, new TypeError('fetch failed'));
    const error = await failure(createInstagramClient(config).publish('recipiente'));
    assert.ok(!(error instanceof InstagramRejectedError));
    assert.equal(fetch.mock.callCount(), 1);
  });

  test('uma recusa traz a mensagem do Instagram e nunca o token', async (t) => {
    mockFetch(t, rejection());
    const error = await failure(createInstagramClient(config).publish('recipiente'));
    assert.ok(error instanceof InstagramRejectedError);
    assert.match(error.message, /Invalid image/);
    assert.ok(!error.message.includes(TOKEN));
  });
});
