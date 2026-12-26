import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { createInstagramReader, downloadImage } from '../../src/shared/instagram-reader.ts';
import { settleWithFakeClock } from '../support/fake-clock.ts';

const TOKEN = 'token-segredo';
const reader = createInstagramReader({ token: TOKEN, accountId: '123' });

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

const listing = (...data: object[]) => Response.json({ business_discovery: { media: { data } }, id: '123' });

const media = (id: string, fields: object) => ({
  id,
  permalink: `https://www.instagram.com/p/${id}/`,
  timestamp: '2026-12-01T15:30:00+0000',
  ...fields,
});

const image = (url: string) => ({ media_type: 'IMAGE', media_url: url });

describe('createInstagramReader', () => {
  test('pede os posts do perfil com o token só no header', async (t) => {
    const fetch = mockFetch(t, listing());
    assert.deepEqual(await reader.recentPosts('sinterufsc', 12), []);

    const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [string, RequestInit];
    const { origin, pathname, searchParams } = new URL(url);
    assert.equal(`${origin}${pathname}`, 'https://graph.facebook.com/v27.0/123');
    assert.equal(
      searchParams.get('fields'),
      'business_discovery.username(sinterufsc){media.limit(12){id,caption,media_type,media_url,permalink,timestamp,children{media_type,media_url}}}',
    );
    assert.ok(!url.includes(TOKEN));
    assert.equal(new Headers(init.headers).get('Authorization'), `Bearer ${TOKEN}`);
    assert.ok(init.signal);
  });

  test('converte imagem, carrossel e vídeo', async (t) => {
    const slides = Array.from({ length: 12 }, (_, i) => image(`https://cdn.exemplo/${i}.jpg`));
    const video = { media_type: 'VIDEO', media_url: 'https://cdn.exemplo/v.mp4' };
    mockFetch(
      t,
      listing(
        media('a', { ...image('https://cdn.exemplo/a.jpg'), caption: 'Edital aberto' }),
        media('b', { media_type: 'CAROUSEL_ALBUM', children: { data: [video, ...slides] } }),
        media('c', video),
      ),
    );
    const [single, carousel, reel] = await reader.recentPosts('sinterufsc', 3);

    assert.deepEqual(single, {
      id: 'a',
      caption: 'Edital aberto',
      permalink: 'https://www.instagram.com/p/a/',
      publishedAt: new Date('2026-12-01T15:30:00Z'),
      imageUrls: ['https://cdn.exemplo/a.jpg'],
    });
    assert.equal(carousel!.caption, '');
    assert.deepEqual(carousel!.imageUrls, slides.slice(0, 10).map((slide) => slide.media_url));
    assert.deepEqual(reel!.imageUrls, []);
  });

  test('recusa nome de perfil que mudaria o pedido, sem acessar a rede', async (t) => {
    const fetch = mockFetch(t);
    await assert.rejects(reader.recentPosts('a){id}', 5), /perfil/);
    assert.equal(fetch.mock.callCount(), 0);
  });

  test('repete só falha passageira', async (t) => {
    const fetch = mockFetch(t, new TypeError('fetch failed'), new Response('', { status: 503 }), listing());
    assert.deepEqual(await settleWithFakeClock(t, reader.recentPosts('sinterufsc', 5)), []);
    assert.equal(fetch.mock.callCount(), 3);
  });

  test('a falta de permissão diz do que o token precisa, sem mostrá-lo', async (t) => {
    const fetch = mockFetch(
      t,
      Response.json({ error: { message: `(#10) Not allowed for ${TOKEN}`, code: 10 } }, { status: 400 }),
    );
    const error = await failure(reader.recentPosts('sinterufsc', 5));
    assert.match(error.message, /instagram_basic.*instagram_manage_insights/);
    assert.ok(!error.message.includes(TOKEN));
    assert.equal(fetch.mock.callCount(), 1);
  });

  test('recusa token com quebra de linha sem repeti-lo', () => {
    assert.throws(
      () => createInstagramReader({ token: 'seg\nredo', accountId: '1' }),
      (error: Error) => !error.message.includes('redo'),
    );
  });
});

describe('downloadImage', () => {
  const file = (body: BodyInit, type: string) => new Response(body, { headers: { 'Content-Type': type } });

  test('devolve a imagem como data URL', async (t) => {
    mockFetch(t, file('abc', 'image/png'));
    assert.equal(await downloadImage('https://cdn.exemplo/a.png'), 'data:image/png;base64,YWJj');
  });

  test('repete falha passageira', async (t) => {
    mockFetch(t, new Response('', { status: 500 }), file('abc', 'image/webp'));
    const result = await settleWithFakeClock(t, downloadImage('https://cdn.exemplo/a.webp'));
    assert.match(result, /^data:image\/webp;base64,/);
  });

  test('só aceita https, inclusive nos redirecionamentos', async (t) => {
    const fetch = mockFetch(t, new Response(null, { status: 302, headers: { Location: 'http://cdn.exemplo/a.jpg' } }));
    await assert.rejects(downloadImage('http://cdn.exemplo/a.jpg'), /https/);
    assert.equal(fetch.mock.callCount(), 0);
    await assert.rejects(downloadImage('https://cdn.exemplo/a.jpg'), /não permitido/);
    assert.equal(fetch.mock.callCount(), 1);
  });

  test('recusa outros tipos e imagem maior que 5 MB', async (t) => {
    mockFetch(t, file('<html>', 'text/html'), file(new Uint8Array(5 * 1024 * 1024 + 1), 'image/jpeg'));
    await assert.rejects(downloadImage('https://cdn.exemplo/a.jpg'), /JPEG, PNG ou WebP/);
    await assert.rejects(downloadImage('https://cdn.exemplo/b.jpg'), /5 MB/);
  });
});
