import { retry, type RetryAttempt } from '../../shared/retry.ts';

const BASE_URL = 'https://oportunidadesinternacionais.ufsc.br/wp-json/wp/v2';
const TAG_SLUG = 'graduacao';
const SINTER_URL = 'https://sinter.ufsc.br/wp-json/wp/v2';
const SINTER_POSTS_SINCE = '2025-01-01T00:00:00';
const SINTER_PAGE_IDS = [12370, 9717, 24956, 7139, 37930, 37938];
const JSON_LIST_START = '[{"id":';
const PER_PAGE = 100;
const TIMEOUT_MS = 15_000;
const RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 1000;
const RETRY_MAX_DELAY_MS = 30_000;

export const PUBLICATION_SOURCES = ['oportunidades', 'sinter'] as const;

export type PublicationSource = (typeof PUBLICATION_SOURCES)[number];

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
  return fetchAllPages(`${BASE_URL}/posts?tags=${tagId}&per_page=${PER_PAGE}`);
}

export async function fetchSinterPosts(): Promise<TagPosts> {
  const posts = await fetchAllPages(
    `${SINTER_URL}/posts?per_page=${PER_PAGE}&after=${SINTER_POSTS_SINCE}&lang=pt`,
  );
  const pages = await fetchAllPages(
    `${SINTER_URL}/pages?include=${SINTER_PAGE_IDS.join(',')}&per_page=${PER_PAGE}&lang=pt`,
  );

  return {
    posts: [...posts.posts, ...pages.posts],
    reportedTotal: posts.reportedTotal + pages.reportedTotal,
  };
}

async function fetchAllPages(listUrl: string): Promise<TagPosts> {
  const firstPage = await fetchPostsPage(listUrl, 1);
  const otherPages = await Promise.all(range(2, firstPage.totalPages).map((page) => fetchPostsPage(listUrl, page)));

  return {
    posts: [firstPage, ...otherPages].flatMap((p) => p.posts),
    reportedTotal: firstPage.totalPosts,
  };
}

async function fetchTagId(slug: string): Promise<number> {
  const { body: tags } = await getJson<WordPressTag[]>(`${BASE_URL}/tags?slug=${encodeURIComponent(slug)}`);

  const tag = tags[0];
  if (!tag) throw new Error(`Tag "${slug}" não encontrada no WordPress da UFSC`);
  return tag.id;
}

async function fetchPostsPage(listUrl: string, page: number) {
  const { body, headers } = await getJson<WordPressPost[]>(`${listUrl}&page=${page}`);

  return {
    posts: body,
    totalPages: Number(headers.get('X-WP-TotalPages') ?? 1),
    totalPosts: Number(headers.get('X-WP-Total') ?? 0),
  };
}

class HttpError extends Error {
  readonly status: number;
  readonly retryAfterMs: number | undefined;

  constructor(status: number, url: string, retryAfter: string | null) {
    super(`WordPress da UFSC respondeu HTTP ${status} em ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.retryAfterMs = parseRetryAfter(retryAfter);
  }
}

async function getJson<T>(url: string): Promise<{ body: T; headers: Headers }> {
  return retry(
    async () => {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new HttpError(res.status, url, res.headers.get('Retry-After'));
      return { body: parseJson<T>(await res.text(), url), headers: res.headers };
    },
    {
      attempts: RETRY_ATTEMPTS,
      baseDelayMs: RETRY_BASE_DELAY_MS,
      maxDelayMs: RETRY_MAX_DELAY_MS,
      shouldRetry: isTransient,
      delayHintMs: (error) => (error instanceof HttpError ? error.retryAfterMs : undefined),
      onRetry: (attempt) => console.warn(describeRetry(attempt, url)),
    },
  );
}

function parseJson<T>(text: string, url: string): T {
  const listStart = text.indexOf(JSON_LIST_START);
  try {
    return JSON.parse(listStart > 0 ? text.slice(listStart) : text) as T;
  } catch (error) {
    throw new Error(`O WordPress da UFSC não respondeu um JSON válido em ${url}`, { cause: error });
  }
}

function isTransient(error: unknown): boolean {
  if (error instanceof HttpError) return error.status >= 500 || error.status === 429;
  if (error instanceof Error && error.name === 'TimeoutError') return true;
  return error instanceof TypeError;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function describeRetry({ attempt, attempts, error, delayMs }: RetryAttempt, url: string): string {
  const reason = error instanceof HttpError ? `HTTP ${error.status}` : error instanceof Error ? error.message : String(error);
  const seconds = (delayMs / 1000).toFixed(1).replace('.', ',');
  return `Tentativa ${attempt} de ${attempts} falhou (${reason}) em ${url}; tentando de novo em ${seconds} s.`;
}

function range(start: number, end: number): number[] {
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
}
