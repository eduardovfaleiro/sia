import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { makeWordPressPost, mockWordPress } from './oportunidades.fixtures.ts';
import { fetchTagPosts } from '../../../src/modules/oportunidades/oportunidades.source.ts';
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
