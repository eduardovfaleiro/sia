import { createHash } from 'node:crypto';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { isResultPost } from './oportunidades.documents.ts';
import type { Ficha } from './oportunidades.ficha.ts';
import type { Transaction } from './oportunidades.ingestion.ts';
import {
  oportunidades,
  oportunidadesDetails,
  oportunidadesDocumentLinks,
  oportunidadesDocuments,
  oportunidadesRaw,
} from './oportunidades.schema.ts';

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
  const current = await db
    .select({
      id: oportunidades.id,
      title: oportunidades.title,
      rawHash: oportunidadesRaw.hash,
      version: oportunidadesDetails.schemaVersion,
      sourcesHash: oportunidadesDetails.sourcesHash,
    })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .leftJoin(oportunidadesDetails, eq(oportunidadesDetails.opportunityId, oportunidades.id))
    .where(isNull(oportunidades.removedAt))
    .orderBy(desc(oportunidades.publishedAt), desc(oportunidades.id));

  const documentHashes = await findDocumentHashes();
  const pending = current
    .filter((row) => !isResultPost(row.title))
    .map((row) => ({
      ...row,
      currentHash: hashSources(row.rawHash, documentHashes.get(row.id) ?? []),
    }))
    .filter((row) => row.version !== version || row.sourcesHash !== row.currentHash)
    .slice(0, limit);

  return loadContents(pending.map(({ id, rawHash, currentHash }) => ({ id, rawHash, sourcesHash: currentHash })));
}

export async function savePrincipals(tx: Transaction, principals: Map<number, number | null>): Promise<void> {
  for (const [id, principalId] of principals) {
    await tx
      .update(oportunidades)
      .set({ principalId })
      .where(and(eq(oportunidades.id, id), sql`${oportunidades.principalId} is distinct from ${principalId}::int`));
  }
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
