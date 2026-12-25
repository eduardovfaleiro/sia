import { createHash } from 'node:crypto';
import { extractText, getDocumentProxy } from 'unpdf';
import {
  ExternalHttpError,
  ExternalRedirectError,
  fetchExternal,
  isTransientError,
} from '../../shared/external-http.ts';

const MAX_BYTES = 20 * 1024 * 1024;
const PDF_SIGNATURE = '%PDF';

const RESULT_SCHEDULE_CHANGE =
  /cronograma d[eoa]s? (resultados?|homologação)|(alteração|adiamento|prorrogação) d[eoa]s? (divulgação d[eoa]s? )?(resultados?|homologação)/giu;
const RESULT_PUBLICATION =
  /(?<!\p{L})(resultados?|homologação|homologações|homologad[oa]s?|classificad[oa]s?|selecionad[oa]s?|contemplad[oa]s?|aprovad[oa]s|classificação (final|preliminar|geral)|lista de classificação)(?!\p{L})/iu;

export type DocumentLink = { url: string; title: string };

export type DocumentReading =
  | { status: 'disponivel'; text: string; hash: string }
  | { status: 'indisponivel'; reason: string };

type DocumentAddress = { url: string; downloadUrl: string };

class UnreadableDocumentError extends Error {}

export function findDocumentLinks(html: string): DocumentLink[] {
  const titles = new Map<string, string>();
  for (const [, attributes = '', content = ''] of html.matchAll(/<a\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/a>/gi)) {
    const href = /(?<![\w-])href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attributes);
    if (!href) continue;

    const address = parseDocumentAddress(decodeHtmlEntities(href[1] ?? href[2] ?? href[3] ?? '').trim());
    if (address && !titles.get(address.url)) titles.set(address.url, toPlainText(content));
  }
  return Array.from(titles, ([url, title]) => ({ url, title }));
}

export function isResultPost(title: string): boolean {
  return RESULT_PUBLICATION.test(title.replace(RESULT_SCHEDULE_CHANGE, ''));
}

export async function readDocument(url: string): Promise<DocumentReading> {
  const address = parseDocumentAddress(url);
  if (!address) return unavailable('endereço não é de um documento aceito');

  try {
    const bytes = await fetchExternal(address.downloadUrl, { read: readPdfBytes, isAllowedUrl: isAllowedDownloadUrl });
    const hash = createHash('sha256').update(bytes).digest('hex');
    const text = await extractPdfText(bytes);
    return { status: 'disponivel', text, hash };
  } catch (error) {
    if (error instanceof UnreadableDocumentError) return unavailable(error.message);
    if (error instanceof ExternalRedirectError) return unavailable('redirecionamento não permitido');
    if (error instanceof ExternalHttpError && !isTransientError(error)) {
      return unavailable(`o servidor respondeu HTTP ${error.status}`);
    }
    if (isUnknownHost(error)) return unavailable('o host do documento não existe (erro de DNS)');
    throw error;
  }
}

function isUnknownHost(error: unknown): boolean {
  const cause = error instanceof Error ? error.cause : undefined;
  return cause instanceof Error && 'code' in cause && cause.code === 'ENOTFOUND';
}

function unavailable(reason: string): DocumentReading {
  return { status: 'indisponivel', reason };
}

function parseDocumentAddress(href: string): DocumentAddress | undefined {
  const url = URL.parse(href);
  if (!url || !isWebUrlWithoutExtras(url)) return undefined;
  url.protocol = 'https:';
  url.hash = '';

  if (url.hostname === 'drive.google.com') {
    const id = /^\/file\/d\/([\w-]+)\/view/.exec(url.pathname)?.[1];
    if (!id) return undefined;
    return {
      url: `https://drive.google.com/file/d/${id}/view`,
      downloadUrl: `https://drive.google.com/uc?export=download&id=${id}`,
    };
  }

  if (!isUfscHost(url.hostname)) return undefined;

  if (url.hostname === 'arquivos.ufsc.br') {
    const id = /^\/f\/([\w-]+)\/?$/.exec(url.pathname)?.[1];
    if (id) return { url: `https://arquivos.ufsc.br/f/${id}/`, downloadUrl: `https://arquivos.ufsc.br/f/${id}/?dl=1` };
  }

  if (!url.pathname.toLowerCase().endsWith('.pdf')) return undefined;
  return { url: url.href, downloadUrl: url.href };
}

function isWebUrlWithoutExtras({ protocol, username, password, port }: URL): boolean {
  return (protocol === 'https:' || protocol === 'http:') && !username && !password && !port;
}

function isUfscHost(hostname: string): boolean {
  return hostname.endsWith('.ufsc.br');
}

function isAllowedDownloadUrl(url: URL): boolean {
  const { hostname } = url;
  const isAllowedHost =
    isUfscHost(hostname) || hostname === 'drive.google.com' || hostname === 'drive.usercontent.google.com';
  return isAllowedHost && isWebUrlWithoutExtras(url);
}

async function readPdfBytes(response: Response): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw new UnreadableDocumentError('arquivo maior que 20 MB');
    chunks.push(chunk);
  }

  const bytes = Buffer.concat(chunks);
  if (bytes.toString('latin1', 0, PDF_SIGNATURE.length) !== PDF_SIGNATURE) {
    throw new UnreadableDocumentError('o arquivo não é um PDF (pode exigir permissão de acesso)');
  }
  return bytes;
}

async function extractPdfText(bytes: Buffer): Promise<string> {
  const pages = await extractPdfPages(bytes);
  const text = pages
    .map((page) => page.replaceAll('\u0000', '').trim())
    .filter(Boolean)
    .join('\n\n');
  if (!text) throw new UnreadableDocumentError('PDF sem texto (provavelmente só imagem)');
  return text;
}

async function extractPdfPages(bytes: Buffer): Promise<string[]> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
    try {
      return (await extractText(pdf)).text;
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch (error) {
    const needsPassword = error instanceof Error && error.name === 'PasswordException';
    throw new UnreadableDocumentError(needsPassword ? 'PDF protegido por senha' : 'PDF corrompido ou ilegível', {
      cause: error,
    });
  }
}

function toPlainText(html: string): string {
  const withoutTags = html.replace(/<br\b[^>]*>/gi, ' ').replace(/<[^>]*>/g, '');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
};

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (original, code: string) => {
    if (code[0] === '#') {
      const isHex = code[1]?.toLowerCase() === 'x';
      return String.fromCodePoint(parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10));
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? original;
  });
}
