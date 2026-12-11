import type { TestContext } from 'node:test';
import type { WordPressPost } from '../../../src/modules/oportunidades/oportunidades.source.ts';

/**
 * Dados de teste. `makeWordPressPost` cria um post no formato da API do WordPress com valores
 * realistas; cada teste sobrescreve só o que importa para ele.
 */
export function makeWordPressPost(overrides: Partial<WordPressPost> = {}): WordPressPost {
  return {
    id: 7853,
    date_gmt: '2026-11-23T14:27:11',
    modified_gmt: '2026-11-23T14:27:19',
    link: 'https://oportunidadesinternacionais.ufsc.br/2026/11/23/alemanha-international-student-week/',
    title: { rendered: '[Alemanha] International Student Week in Ilmenau 2027' },
    content: { rendered: '<p>A TU Ilmenau abre inscrições até 1º de dezembro.</p>' },
    ...overrides,
  };
}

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
export function mockWordPress(t: TestContext, { tags = [{ id: 249, slug: 'graduacao' }], pages = [[]], postsStatus = 200 }: FakeWordPress) {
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
