import { createHash } from 'node:crypto';
import { and, desc, eq, getTableColumns, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { isResultPost } from './oportunidades.documents.ts';
import type { Ficha } from './oportunidades.ficha.ts';
import type { Transaction } from './oportunidades.ingestion.ts';
import type { LinkablePublication } from './oportunidades.linking.ts';
import {
  oportunidades,
  oportunidadesDetails,
  oportunidadesDocumentLinks,
  oportunidadesDocuments,
  oportunidadesRaw,
} from './oportunidades.schema.ts';
import { decodeHtmlEntities } from './oportunidades.transform.ts';

export type FichaOrigin = { model: string; version: string; rawHash: string; sourcesHash: string };

export type PendingFicha = {
  id: number;
  title: string;
  link: string;
  publishedAt: Date;
  text: string;
  documents: { title: string; url: string; text: string }[];
  rawHash: string;
  sourcesHash: string;
};

export async function saveFicha(
  id: number,
  ficha: Ficha,
  { model, version, rawHash, sourcesHash }: FichaOrigin,
): Promise<void> {
  const values = { ...ficha, model, schemaVersion: version, rawHash, sourcesHash };

  await db
    .insert(oportunidadesDetails)
    .values({ opportunityId: id, ...values })
    .onConflictDoUpdate({
      target: oportunidadesDetails.opportunityId,
      set: { ...values, extractedAt: sql`now()` },
    });
}

export async function findPendingFichas(version: string, limit: number): Promise<PendingFicha[]> {
  const pending = (await listCurrent()).filter((row) => isPending(row, version)).slice(0, limit);
  return loadContents(pending);
}

export async function countPendingFichas(version: string): Promise<number> {
  return (await listCurrent()).filter((row) => isPending(row, version)).length;
}

export type StoredSources = { savedVersion: string | null; savedSourcesHash: string | null };

export async function findPublications(ids: number[]): Promise<(PendingFicha & StoredSources)[]> {
  const wanted = new Set(ids);
  const rows = (await listCurrent()).filter((row) => wanted.has(row.id));
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  return (await loadContents(rows)).map((publication) => {
    const { version, savedSourcesHash } = rowsById.get(publication.id)!;
    return { ...publication, savedVersion: version, savedSourcesHash };
  });
}

export async function findPublicationIds(): Promise<Map<string, number>> {
  const rows = await db
    .select({ id: oportunidades.id, source: oportunidadesRaw.source, wpId: oportunidadesRaw.wpId })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .where(isNull(oportunidades.removedAt));
  return new Map(rows.map((row) => [`${row.source}:${row.wpId}`, row.id]));
}

export async function findCurrentFichas(version: string) {
  const rows = await db
    .select({ source: oportunidadesRaw.source, wpId: oportunidadesRaw.wpId, stored: getTableColumns(oportunidadesDetails) })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .innerJoin(oportunidadesDetails, eq(oportunidadesDetails.opportunityId, oportunidades.id))
    .where(and(isNull(oportunidades.removedAt), eq(oportunidadesDetails.schemaVersion, version)))
    .orderBy(oportunidadesRaw.source, oportunidadesRaw.wpId);

  return rows.map(({ source, wpId, stored }) => {
    const { opportunityId, extractedAt, rawHash, sourcesHash, model, schemaVersion, ...ficha } = stored;
    return { source, wpId, rawHash, sourcesHash, model, version: schemaVersion, ficha };
  });
}

export async function findLinkablePublications(): Promise<LinkablePublication[]> {
  const rows = await db
    .select({
      id: oportunidades.id,
      source: oportunidadesRaw.source,
      title: oportunidades.title,
      link: oportunidades.link,
      publishedAt: oportunidades.publishedAt,
      contentHtml: oportunidades.contentHtml,
      publicationKind: oportunidadesDetails.publicationKind,
      program: oportunidadesDetails.program,
      deadline: oportunidadesDetails.deadline,
    })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .leftJoin(oportunidadesDetails, eq(oportunidadesDetails.opportunityId, oportunidades.id))
    .where(isNull(oportunidades.removedAt));
  const documents = await db
    .select({ id: oportunidadesDocumentLinks.opportunityId, url: oportunidadesDocuments.url })
    .from(oportunidadesDocumentLinks)
    .innerJoin(oportunidadesDocuments, eq(oportunidadesDocuments.id, oportunidadesDocumentLinks.documentId));
  const documentUrls = Map.groupBy(documents, (document) => document.id);

  return rows.map(({ contentHtml, publishedAt, ...row }) => ({
    ...row,
    publishedAt: publishedAt.toISOString(),
    documentUrls: (documentUrls.get(row.id) ?? []).map((document) => document.url),
    linkedUrls: findLinkedUrls(contentHtml),
  }));
}

export async function savePrincipals(tx: Transaction, principals: Map<number, number | null>): Promise<void> {
  if (principals.size === 0) return;

  const pairs = JSON.stringify(Array.from(principals, ([id, principal_id]) => ({ id, principal_id })));
  await tx.execute(sql`
    update oportunidades
    set principal_id = pares.principal_id
    from jsonb_to_recordset(${pairs}::jsonb) as pares(id int, principal_id int)
    where oportunidades.id = pares.id and oportunidades.principal_id is distinct from pares.principal_id
  `);
}

async function listCurrent() {
  const rows = await db
    .select({
      id: oportunidades.id,
      title: oportunidades.title,
      rawHash: oportunidadesRaw.hash,
      version: oportunidadesDetails.schemaVersion,
      savedSourcesHash: oportunidadesDetails.sourcesHash,
    })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .leftJoin(oportunidadesDetails, eq(oportunidadesDetails.opportunityId, oportunidades.id))
    .where(isNull(oportunidades.removedAt))
    .orderBy(desc(oportunidades.publishedAt), desc(oportunidades.id));
  const documentHashes = await findDocumentHashes();

  return rows.map((row) => ({ ...row, sourcesHash: hashSources(row.rawHash, documentHashes.get(row.id) ?? []) }));
}

function isPending(row: Awaited<ReturnType<typeof listCurrent>>[number], version: string): boolean {
  return !isResultPost(row.title) && (row.version !== version || row.savedSourcesHash !== row.sourcesHash);
}

function findLinkedUrls(html: string): string[] {
  return Array.from(html.matchAll(/<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi), ([, double, single]) =>
    decodeHtmlEntities(double ?? single ?? ''),
  );
}

function hashSources(rawHash: string, documentHashes: string[]): string {
  return createHash('sha256').update([rawHash, ...documentHashes.toSorted()].join('')).digest('hex');
}

async function findDocumentHashes(): Promise<Map<number, string[]>> {
  const rows = await db
    .select({ id: oportunidadesDocumentLinks.opportunityId, hash: oportunidadesDocuments.hash })
    .from(oportunidadesDocumentLinks)
    .innerJoin(oportunidadesDocuments, eq(oportunidadesDocuments.id, oportunidadesDocumentLinks.documentId))
    .where(eq(oportunidadesDocuments.status, 'disponivel'));

  const hashes = new Map<number, string[]>();
  for (const { id, hash } of rows) hashes.set(id, [...(hashes.get(id) ?? []), hash!]);
  return hashes;
}

async function loadContents(
  pending: Pick<PendingFicha, 'id' | 'rawHash' | 'sourcesHash'>[],
): Promise<PendingFicha[]> {
  if (pending.length === 0) return [];
  const ids = pending.map((item) => item.id);

  const posts = await db
    .select({
      id: oportunidades.id,
      title: oportunidades.title,
      link: oportunidades.link,
      publishedAt: oportunidades.publishedAt,
      text: oportunidades.contentText,
    })
    .from(oportunidades)
    .where(inArray(oportunidades.id, ids));
  const documents = await db
    .select({
      id: oportunidadesDocumentLinks.opportunityId,
      title: oportunidadesDocumentLinks.title,
      url: oportunidadesDocuments.url,
      text: oportunidadesDocuments.text,
    })
    .from(oportunidadesDocumentLinks)
    .innerJoin(oportunidadesDocuments, eq(oportunidadesDocuments.id, oportunidadesDocumentLinks.documentId))
    .where(and(inArray(oportunidadesDocumentLinks.opportunityId, ids), eq(oportunidadesDocuments.status, 'disponivel')))
    .orderBy(oportunidadesDocuments.id);
  const postsById = new Map(posts.map((post) => [post.id, post]));

  return pending.map((item) => ({
    ...postsById.get(item.id)!,
    documents: documents
      .filter((document) => document.id === item.id)
      .map(({ title, url, text }) => ({ title, url, text: text! })),
    rawHash: item.rawHash,
    sourcesHash: item.sourcesHash,
  }));
}
