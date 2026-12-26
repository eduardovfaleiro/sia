import timers from 'node:timers/promises';
import { z } from 'zod';
import { ExternalHttpError, isTransientError } from './external-http.ts';
import { retry } from './retry.ts';

const API_URL = 'https://graph.facebook.com/v27.0';
const TIMEOUT_MS = 60_000;
const STATUS_CHECKS = 5;
const STATUS_INTERVAL_MS = 60_000;

export type InstagramConfig = { token: string; accountId: string };
export type InstagramMedia =
  | { kind: 'post'; imageUrl: string; caption: string }
  | { kind: 'story'; imageUrl: string };
export type InstagramClient = {
  prepare: (media: InstagramMedia) => Promise<string>;
  publish: (containerId: string) => Promise<string>;
};

const createdSchema = z.object({ id: z.string().min(1) });
const statusSchema = z.object({ status_code: z.string() });
const rejectionSchema = z.object({ error: z.object({ message: z.string(), code: z.number().optional() }) });

export class InstagramRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InstagramRejectedError';
  }
}

export function createInstagramClient({ token, accountId }: InstagramConfig): InstagramClient {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const post = (path: string, body: Record<string, string>) =>
    request(`${API_URL}/${accountId}/${path}`, createdSchema, { method: 'POST', headers, body: JSON.stringify(body) });
  const readStatus = (containerId: string) =>
    request(`${API_URL}/${encodeURIComponent(containerId)}?fields=status_code`, statusSchema, { headers });

  return {
    async prepare(media) {
      const { id } = await retryTransient(() => post('media', mediaFields(media)));
      for (let check = 1; check <= STATUS_CHECKS; check++) {
        const { status_code: status } = await retryTransient(() => readStatus(id));
        if (status === 'FINISHED') return id;
        if (status !== 'IN_PROGRESS') {
          throw new InstagramRejectedError(`O Instagram não conseguiu processar a imagem (${status})`);
        }
        if (check < STATUS_CHECKS) await timers.setTimeout(STATUS_INTERVAL_MS);
      }
      throw new InstagramRejectedError('O Instagram demorou demais para processar a imagem');
    },
    async publish(containerId) {
      const { id } = await post('media_publish', { creation_id: containerId });
      return id;
    },
  };
}

function mediaFields(media: InstagramMedia): Record<string, string> {
  if (media.kind === 'story') return { image_url: media.imageUrl, media_type: 'STORIES' };
  return { image_url: media.imageUrl, caption: media.caption };
}

async function request<T>(url: string, schema: z.ZodType<T>, init: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body: unknown = await response.json().catch(() => undefined);
  if (response.status >= 500) throw new ExternalHttpError(response.status, withoutQuery(url));
  if (!response.ok) throw new InstagramRejectedError(describeRejection(response.status, body));
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error(`O Instagram respondeu fora do formato esperado em ${withoutQuery(url)}`);
  return parsed.data;
}

function describeRejection(status: number, body: unknown): string {
  const parsed = rejectionSchema.safeParse(body);
  if (!parsed.success) return `O Instagram recusou o pedido (HTTP ${status})`;
  const { message, code } = parsed.data.error;
  return `O Instagram recusou o pedido (HTTP ${status}, código ${code ?? 'não informado'}): ${message}`;
}

function withoutQuery(url: string): string {
  return url.split('?')[0]!;
}

function retryTransient<T>(operation: () => Promise<T>): Promise<T> {
  return retry(operation, {
    attempts: 3,
    baseDelayMs: 2000,
    maxDelayMs: 30_000,
    shouldRetry: isTransientError,
    onRetry: ({ attempt, attempts, error }) =>
      console.warn(`Tentativa ${attempt} de ${attempts} no Instagram falhou (${error instanceof Error ? error.message : error}).`),
  });
}
