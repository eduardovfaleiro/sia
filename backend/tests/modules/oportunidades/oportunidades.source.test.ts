import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { fetchTagPosts, type WordPressPost } from '../../../src/modules/oportunidades/oportunidades.source.ts';

type FakeWordPress = {
  tags?: unknown[];
  pages?: WordPressPost[][];
  /** Status HTTP para as requisições de posts (padrão 200). */
  postsStatus?: number;
};

/**
 * Substitui o `fetch` global por um que responde como a API do WordPress, sem acessar a rede.
 * O mock é desfeito automaticamente no fim do teste.
 */
function mockWordPress(t: TestContext, { tags = [{ id: 249, slug: 'graduacao' }], pages = [[]], postsStatus = 200 }: FakeWordPress) {
  const total = pages.flat().length;

  const fakeFetch = async (input: string | URL | Request): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);

    if (url.pathname.endsWith('/tags')) return Response.json(tags);

    const page = Number(url.searchParams.get('page'));
    return Response.json(pages[page - 1] ?? [], {
      status: postsStatus,
      headers: { 'X-WP-Total': String(total), 'X-WP-TotalPages': String(pages.length) },
    });
  };

  return t.mock.method(globalThis, 'fetch', fakeFetch);
}

const requestedUrls = (fetchMock: ReturnType<typeof mockWordPress>) =>
  fetchMock.mock.calls.map((call) => new URL(String(call.arguments[0])));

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
    // A camada bruta precisa do JSON completo, não só dos campos tipados.
    const post = { ...makeWordPressPost(), excerpt: { rendered: '<p>Resumo</p>' } };
    mockWordPress(t, { pages: [[post]] });

    const { posts } = await fetchTagPosts();

    assert.deepEqual(posts[0], post);
  });

  test('falha quando a tag não existe', async (t) => {
    mockWordPress(t, { tags: [] });

    await assert.rejects(fetchTagPosts(), /Tag "graduacao" não encontrada/);
  });

  test('falha quando o WordPress responde com erro HTTP', async (t) => {
    mockWordPress(t, { pages: [[makeWordPressPost()]], postsStatus: 500 });

    await assert.rejects(fetchTagPosts(), /HTTP 500/);
  });
});
