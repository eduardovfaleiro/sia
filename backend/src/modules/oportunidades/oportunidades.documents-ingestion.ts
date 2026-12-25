import { inArray, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { findDocumentLinks, isResultPost, readDocument, type DocumentLink, type DocumentReading } from './oportunidades.documents.ts';
import type { Transaction } from './oportunidades.ingestion.ts';
import { oportunidadesDocumentLinks, oportunidadesDocuments } from './oportunidades.schema.ts';
import type { WordPressPost } from './oportunidades.source.ts';
import { decodeHtmlEntities } from './oportunidades.transform.ts';

const PARALLEL_READS = 6;
const RECENT_MONTHS = 6;

export type PostDocuments = { links: DocumentLink[]; recent: boolean };
export type ReadDocuments = Map<string, DocumentReading>;

export function findPostDocuments(post: WordPressPost): PostDocuments {
  const recentSince = new Date();
  recentSince.setUTCMonth(recentSince.getUTCMonth() - RECENT_MONTHS);

  return {
    links: isResultPost(decodeHtmlEntities(post.title.rendered))
      ? []
      : findDocumentLinks(post.content.rendered).filter((link) => !isResultPost(link.title)),
    recent: new Date(`${post.date_gmt}Z`) >= recentSince,
  };
}

export async function readPendingDocuments(posts: PostDocuments[]): Promise<ReadDocuments> {
  const urls = [...new Set(posts.flatMap(({ links }) => links.map((link) => link.url)))];
  if (urls.length === 0) return new Map();

  const stored = await db
    .select({ url: oportunidadesDocuments.url })
    .from(oportunidadesDocuments)
    .where(sql`${inArray(oportunidadesDocuments.url, urls)} and ${oportunidadesDocuments.status} = 'disponivel'`);
  const available = new Set(stored.map((row) => row.url));
  const recent = new Set(posts.filter((post) => post.recent).flatMap(({ links }) => links.map((link) => link.url)));
  const pending = urls.filter((url) => !available.has(url) || recent.has(url));

  return readInParallel(pending);
}

async function readInParallel(urls: string[]): Promise<ReadDocuments> {
  const readings = new Map<string, DocumentReading>();
  const queue = [...urls];
  let failure: { error: unknown } | undefined;

  const worker = async () => {
    for (let url = queue.shift(); url !== undefined && !failure; url = queue.shift()) {
      try {
        readings.set(url, await readDocument(url));
      } catch (error) {
        failure ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_READS }, worker));

  if (failure) throw failure.error;
  return new Map(urls.map((url) => [url, readings.get(url)!]));
}

export async function saveDocuments(tx: Transaction, readings: ReadDocuments): Promise<void> {
  if (readings.size === 0) return;

  const keepsStoredText = sql`${oportunidadesDocuments.status} = 'disponivel' and excluded.situacao = 'indisponivel'`;
  const unlessKept = (column: string) =>
    sql`case when ${keepsStoredText} then ${sql.raw(`oportunidades_documentos.${column}`)} else ${sql.raw(`excluded.${column}`)} end`;

  await tx
    .insert(oportunidadesDocuments)
    .values(Array.from(readings, ([url, reading]) => ({ url, ...reading })))
    .onConflictDoUpdate({
      target: oportunidadesDocuments.url,
      set: {
        hash: unlessKept('hash'),
        text: unlessKept('texto'),
        status: unlessKept('situacao'),
        reason: unlessKept('motivo'),
        checkedAt: sql`now()`,
        updatedAt: sql`case
          when not (${keepsStoredText})
            and (oportunidades_documentos.hash is distinct from excluded.hash or oportunidades_documentos.situacao <> excluded.situacao)
          then now()
          else oportunidades_documentos.atualizado_em
        end`,
      },
    });
}

export async function saveDocumentLinks(tx: Transaction, linksById: Map<number, DocumentLink[]>): Promise<void> {
  if (linksById.size === 0) return;

  await tx.delete(oportunidadesDocumentLinks).where(inArray(oportunidadesDocumentLinks.opportunityId, [...linksById.keys()]));

  const urls = [...new Set([...linksById.values()].flatMap((links) => links.map((link) => link.url)))];
  if (urls.length === 0) return;

  const stored = await tx
    .select({ id: oportunidadesDocuments.id, url: oportunidadesDocuments.url })
    .from(oportunidadesDocuments)
    .where(inArray(oportunidadesDocuments.url, urls));
  const documentIds = new Map(stored.map((row) => [row.url, row.id]));

  await tx.insert(oportunidadesDocumentLinks).values(
    [...linksById].flatMap(([opportunityId, links]) =>
      links.map((link) => ({ opportunityId, documentId: documentIds.get(link.url)!, title: link.title })),
    ),
  );
}
