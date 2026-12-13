import type { TestContext } from 'node:test';
import type { WordPressPost } from '../../../src/modules/oportunidades/oportunidades.source.ts';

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
  postsStatus?: number;
  reportedTotal?: number;
};

export function mockWordPress(t: TestContext, { tags = [{ id: 249, slug: 'graduacao' }], pages = [[]], postsStatus = 200, reportedTotal }: FakeWordPress) {
  const total = reportedTotal ?? pages.flat().length;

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
