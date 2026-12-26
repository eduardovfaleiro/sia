import { z } from 'zod';
import { ExternalHttpError, fetchExternal, isTransientError } from './external-http.ts';
import { retry } from './retry.ts';

const API_URL = 'https://graph.facebook.com/v27.0';
const TIMEOUT_MS = 60_000;
const MAX_CAROUSEL_IMAGES = 10;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const USERNAME = /^[A-Za-z0-9._]+$/;

export type InstagramMedia = { id: string; caption: string; permalink: string; publishedAt: Date; imageUrls: string[] };
export type InstagramReader = { recentPosts: (username: string, limit: number) => Promise<InstagramMedia[]> };

const fileSchema = z.object({ media_type: z.string(), media_url: z.string().optional() });

const mediaSchema = fileSchema.extend({
  id: z.string().min(1),
  caption: z.string().optional(),
  permalink: z.string(),
  timestamp: z.string().transform((value) => new Date(value)).pipe(z.date()),
  children: z.object({ data: z.array(fileSchema) }).optional(),
});

const discoverySchema = z.object({
  business_discovery: z.object({ media: z.object({ data: z.array(mediaSchema) }).optional() }),
});

const rejectionSchema = z.object({ error: z.object({ message: z.string(), code: z.number().optional() }) });

type File = z.infer<typeof fileSchema>;
type Media = z.infer<typeof mediaSchema>;

export function createInstagramReader({ token, accountId }: { token: string; accountId: string }): InstagramReader {
  const key = token.trim();
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw new Error('O token do Instagram tem espaços, quebras de linha ou caracteres inválidos');
  }
  const profileUrl = `${API_URL}/${encodeURIComponent(accountId)}`;

  return {
    async recentPosts(username, limit) {
      if (!USERNAME.test(username)) throw new Error('Nome de perfil do Instagram inválido');
      if (!Number.isInteger(limit) || limit < 1) throw new Error('O limite de posts deve ser um inteiro positivo');
      const fields = `business_discovery.username(${username}){media.limit(${limit}){id,caption,media_type,media_url,permalink,timestamp,children{media_type,media_url}}}`;
      const url = `${profileUrl}?${new URLSearchParams({ fields })}`;
      const data = await retry(() => requestPosts(url, profileUrl, key), {
        attempts: 3,
        baseDelayMs: 2000,
        maxDelayMs: 30_000,
        shouldRetry: isTransientError,
        delayHintMs: (error) => (error instanceof ExternalHttpError ? error.retryAfterMs : undefined),
        onRetry: ({ attempt, attempts, error }) =>
          console.warn(`Tentativa ${attempt} de ${attempts} no Instagram falhou (${error instanceof Error ? error.message : error}).`),
      });
      return data.map(toInstagramMedia);
    },
  };
}

export async function downloadImage(url: string): Promise<string> {
  if (!isHttps(URL.parse(url))) throw new Error('A imagem precisa ter um endereço https');
  return fetchExternal(url, { isAllowedUrl: isHttps, read: readDataUrl });
}

async function requestPosts(url: string, profileUrl: string, token: string): Promise<Media[]> {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status >= 500 || response.status === 429) {
    await response.body?.cancel();
    throw new ExternalHttpError(response.status, profileUrl, response.headers.get('Retry-After'));
  }
  const body: unknown = await response.json().catch((error: unknown) => {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  });
  if (!response.ok) throw new Error(describeRejection(response.status, body).replaceAll(token, '***'));
  const parsed = discoverySchema.safeParse(body);
  if (!parsed.success) throw new Error(`O Instagram respondeu fora do formato esperado em ${profileUrl}`);
  return parsed.data.business_discovery.media?.data ?? [];
}

function describeRejection(status: number, body: unknown): string {
  const parsed = rejectionSchema.safeParse(body);
  if (!parsed.success) return `O Instagram recusou o pedido (HTTP ${status})`;
  const { message, code } = parsed.data.error;
  const description = `O Instagram recusou o pedido (HTTP ${status}, código ${code ?? 'não informado'}): ${message}`;
  if (!isMissingPermission(message, code)) return description;
  return `${description}. O token precisa das permissões instagram_basic e instagram_manage_insights`;
}

function isMissingPermission(message: string, code: number | undefined): boolean {
  if (code !== undefined && (code === 10 || (code >= 200 && code < 300))) return true;
  return /permission/i.test(message);
}

function toInstagramMedia(media: Media): InstagramMedia {
  const files = media.media_type === 'CAROUSEL_ALBUM' ? (media.children?.data ?? []) : [media];
  return {
    id: media.id,
    caption: media.caption ?? '',
    permalink: media.permalink,
    publishedAt: media.timestamp,
    imageUrls: imageUrlsOf(files).slice(0, MAX_CAROUSEL_IMAGES),
  };
}

function imageUrlsOf(files: File[]): string[] {
  return files.flatMap(({ media_type: type, media_url: url }) => (type === 'IMAGE' && url ? [url] : []));
}

function isHttps(url: URL | null): boolean {
  return url?.protocol === 'https:';
}

async function readDataUrl(response: Response): Promise<string> {
  const type = response.headers.get('Content-Type')?.split(';')[0]!.trim().toLowerCase() ?? '';
  if (!IMAGE_TYPES.includes(type)) {
    await response.body?.cancel();
    throw new Error('A imagem precisa ser JPEG, PNG ou WebP');
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_IMAGE_BYTES) throw new Error('A imagem é maior que 5 MB');
    chunks.push(chunk);
  }
  return `data:${type};base64,${Buffer.concat(chunks).toString('base64')}`;
}
