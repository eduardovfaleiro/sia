const BASE_URL = 'https://oportunidadesinternacionais.ufsc.br/wp-json/wp/v2';
const TAG_SLUG = 'graduacao';
const PER_PAGE = 100;
const TIMEOUT_MS = 15_000;

type WordPressTag = { id: number; slug: string };

export type WordPressPost = {
  id: number;
  date_gmt: string;
  modified_gmt: string;
  link: string;
  title: { rendered: string };
  content: { rendered: string };
};

export type TagPosts = {
  posts: WordPressPost[];
  reportedTotal: number;
};

export async function fetchTagPosts(): Promise<TagPosts> {
  const tagId = await fetchTagId(TAG_SLUG);

  const firstPage = await fetchPostsPage(tagId, 1);
  const otherPages = await Promise.all(
    range(2, firstPage.totalPages).map((page) => fetchPostsPage(tagId, page)),
  );

  return {
    posts: [firstPage, ...otherPages].flatMap((p) => p.posts),
    reportedTotal: firstPage.totalPosts,
  };
}

async function fetchTagId(slug: string): Promise<number> {
  const res = await get(`${BASE_URL}/tags?slug=${encodeURIComponent(slug)}`);
  const tags = (await res.json()) as WordPressTag[];

  const tag = tags[0];
  if (!tag) throw new Error(`Tag "${slug}" não encontrada no WordPress da UFSC`);
  return tag.id;
}

async function fetchPostsPage(tagId: number, page: number) {
  const res = await get(`${BASE_URL}/posts?tags=${tagId}&per_page=${PER_PAGE}&page=${page}`);

  return {
    posts: (await res.json()) as WordPressPost[],
    totalPages: Number(res.headers.get('X-WP-TotalPages') ?? 1),
    totalPosts: Number(res.headers.get('X-WP-Total') ?? 0),
  };
}

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`WordPress da UFSC respondeu HTTP ${res.status} em ${url}`);
  return res;
}

function range(start: number, end: number): number[] {
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
}
