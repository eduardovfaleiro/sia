import { retry, type RetryAttempt } from '../../shared/retry.ts';

const BASE_URL = 'https://oportunidadesinternacionais.ufsc.br/wp-json/wp/v2';
const TAG_SLUG = 'graduacao';
const PER_PAGE = 100;
const TIMEOUT_MS = 15_000;
const RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 1000;
const RETRY_MAX_DELAY_MS = 30_000;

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
  const { body: tags } = await getJson<WordPressTag[]>(`${BASE_URL}/tags?slug=${encodeURIComponent(slug)}`);

  const tag = tags[0];
  if (!tag) throw new Error(`Tag "${slug}" não encontrada no WordPress da UFSC`);
  return tag.id;
}

async function fetchPostsPage(tagId: number, page: number) {
  const { body, headers } = await getJson<WordPressPost[]>(
    `${BASE_URL}/posts?tags=${tagId}&per_page=${PER_PAGE}&page=${page}`,
  );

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
      return { body: (await res.json()) as T, headers: res.headers };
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
