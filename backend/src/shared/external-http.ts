import { retry, type RetryAttempt } from './retry.ts';

const TIMEOUT_MS = 15_000;
const RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 1000;
const RETRY_MAX_DELAY_MS = 30_000;
const MAX_REDIRECTS = 5;
const REDIRECT_STATUSES = [301, 302, 303, 307, 308];

export type FetchExternalOptions = {
  isAllowedUrl?: (url: URL) => boolean;
};

export class ExternalHttpError extends Error {
  readonly status: number;
  readonly retryAfterMs: number | undefined;

  constructor(status: number, url: string, retryAfter: string | null = null) {
    super(`Servidor externo respondeu HTTP ${status} em ${url}`);
    this.name = 'ExternalHttpError';
    this.status = status;
    this.retryAfterMs = parseRetryAfter(retryAfter);
  }
}

export class ExternalRedirectError extends Error {
  constructor(reason: string, url: string) {
    super(`${reason} em ${url}`);
    this.name = 'ExternalRedirectError';
  }
}

export function isTransientError(error: unknown): boolean {
  if (error instanceof ExternalHttpError) return error.status >= 500 || error.status === 429;
  if (error instanceof Error && error.name === 'TimeoutError') return true;
  return error instanceof TypeError;
}

export function fetchExternal(url: string, options?: FetchExternalOptions): Promise<Response>;
export function fetchExternal<T>(
  url: string,
  options: FetchExternalOptions & { read: (response: Response) => Promise<T> },
): Promise<T>;
export function fetchExternal<T>(
  url: string,
  { read, isAllowedUrl }: FetchExternalOptions & { read?: (response: Response) => Promise<T> } = {},
): Promise<T | Response> {
  return retry<T | Response>(
    async () => {
      const signal = AbortSignal.timeout(TIMEOUT_MS);
      const response = isAllowedUrl
        ? await fetchFollowingAllowedRedirects(url, isAllowedUrl, signal)
        : await fetch(url, { signal });
      if (!response.ok) throw new ExternalHttpError(response.status, url, response.headers.get('Retry-After'));
      return read ? read(response) : response;
    },
    {
      attempts: RETRY_ATTEMPTS,
      baseDelayMs: RETRY_BASE_DELAY_MS,
      maxDelayMs: RETRY_MAX_DELAY_MS,
      shouldRetry: isTransientError,
      delayHintMs: (error) => (error instanceof ExternalHttpError ? error.retryAfterMs : undefined),
      onRetry: (attempt) => console.warn(describeRetry(attempt, url)),
    },
  );
}

async function fetchFollowingAllowedRedirects(
  url: string,
  isAllowedUrl: (url: URL) => boolean,
  signal: AbortSignal,
): Promise<Response> {
  let target = new URL(url);
  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
    if (!isAllowedUrl(target)) throw new ExternalRedirectError('Redirecionamento para endereço não permitido', url);

    const response = await fetch(target.href, { signal, redirect: 'manual' });
    const location = response.headers.get('Location');
    if (!REDIRECT_STATUSES.includes(response.status) || location === null) return response;

    await response.body?.cancel();
    target = new URL(location, target);
  }
  throw new ExternalRedirectError('Redirecionamentos demais', url);
}

function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

function describeRetry({ attempt, attempts, error, delayMs }: RetryAttempt, url: string): string {
  const reason =
    error instanceof ExternalHttpError ? `HTTP ${error.status}` : error instanceof Error ? error.message : String(error);
  const seconds = (delayMs / 1000).toFixed(1).replace('.', ',');
  return `Tentativa ${attempt} de ${attempts} falhou (${reason}) em ${url}; tentando de novo em ${seconds} s.`;
}
