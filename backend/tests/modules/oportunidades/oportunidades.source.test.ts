import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { makeWordPressPost, mockWordPress } from './oportunidades.fixtures.ts';
import { fetchSinterPosts, fetchTagPosts } from '../../../src/modules/oportunidades/oportunidades.source.ts';
import { settleWithFakeClock } from '../../support/fake-clock.ts';

const requestedUrls = (fetchMock: ReturnType<typeof mockWordPress>) =>
  fetchMock.mock.calls.map((call) => new URL(String(call.arguments[0])));

const postsRequests = (fetchMock: ReturnType<typeof mockWordPress>) =>
  requestedUrls(fetchMock).filter((url) => url.pathname.endsWith('/posts')).length;

function useFakeClockAndCaptureWarnings(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const warn = t.mock.method(console, 'warn', () => {});
  return () => warn.mock.calls.map((call) => String(call.arguments[0]));
}

describe('fetchTagPosts', () => {
  test('junta os posts de todas as páginas e informa o total da API', async (t) => {
    const pages = [
      [makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })],
      [makeWordPressPost({ id: 3 })],
    ];
    mockWordPress(t, { pages });

    const { posts, reportedTotal } = await fetchTagPosts();

    assert.deepEqual(posts.map((p) => p.id), [1, 2, 3]);
    assert.equal(reportedTotal, 3);
  });

  test('filtra os posts pelo id da tag "graduacao", 100 por página', async (t) => {
    const fetchMock = mockWordPress(t, { tags: [{ id: 249, slug: 'graduacao' }], pages: [[makeWordPressPost()]] });

    await fetchTagPosts();

    const [tagsUrl, postsUrl] = requestedUrls(fetchMock);
    assert.equal(tagsUrl?.searchParams.get('slug'), 'graduacao');
    assert.equal(postsUrl?.searchParams.get('tags'), '249');
    assert.equal(postsUrl?.searchParams.get('per_page'), '100');
  });

  test('devolve o post inteiro, com campos que o tipo não declara', async (t) => {
    const post = { ...makeWordPressPost(), excerpt: { rendered: '<p>Resumo</p>' } };
    mockWordPress(t, { pages: [[post]] });

    const { posts } = await fetchTagPosts();

    assert.deepEqual(posts[0], post);
  });

  test('falha quando a tag não existe', async (t) => {
    mockWordPress(t, { tags: [] });

    await assert.rejects(fetchTagPosts(), /Tag "graduacao" não encontrada/);
  });

  describe('retentativas', () => {
    test('tenta de novo uma resposta 503, avisa no log e devolve os posts', async (t) => {
      const warnings = useFakeClockAndCaptureWarnings(t);
      const fetchMock = mockWordPress(t, { pages: [[makeWordPressPost({ id: 1 })]] });
      fetchMock.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }), 1);

      const { posts } = await settleWithFakeClock(t, fetchTagPosts());

      assert.deepEqual(posts.map((p) => p.id), [1]);
      assert.equal(postsRequests(fetchMock), 2);
      assert.match(warnings()[0] ?? '', /Tentativa 1 de 3 falhou \(HTTP 503\) em .*\/posts/);
    });

    test('tenta de novo uma falha de rede', async (t) => {
      useFakeClockAndCaptureWarnings(t);
      const fetchMock = mockWordPress(t, { pages: [[makeWordPressPost({ id: 1 })]] });
      fetchMock.mock.mockImplementationOnce(async () => {
        throw new TypeError('fetch failed');
      }, 1);

      const { posts } = await settleWithFakeClock(t, fetchTagPosts());

      assert.deepEqual(posts.map((p) => p.id), [1]);
    });

    test('obedece o Retry-After de uma resposta 429', async (t) => {
      const warnings = useFakeClockAndCaptureWarnings(t);
      const fetchMock = mockWordPress(t, { pages: [[makeWordPressPost()]] });
      fetchMock.mock.mockImplementationOnce(
        async () => new Response(null, { status: 429, headers: { 'Retry-After': '7' } }),
        1,
      );

      await settleWithFakeClock(t, fetchTagPosts());

      assert.match(warnings()[0] ?? '', /HTTP 429.*7,0 s/);
    });

    test('não tenta de novo um erro que não passa sozinho, como o 404', async (t) => {
      useFakeClockAndCaptureWarnings(t);
      const fetchMock = mockWordPress(t, { pages: [[makeWordPressPost()]], postsStatus: 404 });

      await assert.rejects(settleWithFakeClock(t, fetchTagPosts()), /HTTP 404/);
      assert.equal(postsRequests(fetchMock), 1);
    });

    test('desiste depois de 3 tentativas e repassa o último erro', async (t) => {
      useFakeClockAndCaptureWarnings(t);
      const fetchMock = mockWordPress(t, { pages: [[makeWordPressPost()]], postsStatus: 500 });

      await assert.rejects(settleWithFakeClock(t, fetchTagPosts()), /HTTP 500/);
      assert.equal(postsRequests(fetchMock), 3);
    });
  });
});

describe('fetchSinterPosts', () => {
  const post = (id: number) => makeWordPressPost({ id });

  test('junta todas as páginas de posts com as páginas fixas e soma os totais', async (t) => {
    mockWordPress(t, { sinter: { posts: [[post(1), post(2)], [post(3)]], pages: [post(7139), post(9717)] } });

    const { posts, reportedTotal } = await fetchSinterPosts();

    assert.deepEqual(posts.map((p) => p.id), [1, 2, 3, 7139, 9717]);
    assert.equal(reportedTotal, 5);
  });

  test('pede os posts em português desde 2025 e só as páginas escolhidas', async (t) => {
    const fetchMock = mockWordPress(t, { sinter: { posts: [[post(1)]] } });

    await fetchSinterPosts();

    const urls = requestedUrls(fetchMock);
    const posts = urls.find((url) => url.pathname.endsWith('/posts'));
    const pages = urls.find((url) => url.pathname.endsWith('/pages'));
    assert.equal(posts?.hostname, 'sinter.ufsc.br');
    assert.equal(posts?.searchParams.get('after'), '2025-01-01T00:00:00');
    assert.equal(posts?.searchParams.get('lang'), 'pt');
    assert.equal(posts?.searchParams.get('per_page'), '100');
    assert.equal(pages?.searchParams.get('include'), '12370,9717,24956,7139,37930,37938');
    assert.equal(pages?.searchParams.get('lang'), 'pt');
  });

  test('descarta o HTML que um plugin escreve antes do JSON', async (t) => {
    const fetchMock = mockWordPress(t, {});
    fetchMock.mock.mockImplementation(async () =>
      new Response(`<script>var slideshow = [1];</script>\n${JSON.stringify([post(7139)])}`),
    );

    const { posts } = await fetchSinterPosts();

    assert.deepEqual(posts.map((p) => p.id), [7139, 7139]);
  });

  test('falha com uma mensagem clara quando a resposta não é JSON', async (t) => {
    const fetchMock = mockWordPress(t, {});
    fetchMock.mock.mockImplementation(async () => new Response('<html>manutenção</html>'));

    await assert.rejects(fetchSinterPosts(), /não respondeu um JSON válido em https:\/\/sinter/);
  });
});
