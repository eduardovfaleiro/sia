import { createHash } from 'node:crypto';
import { and, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import {
  findPostDocuments,
  readPendingDocuments,
  saveDocumentLinks,
  saveDocuments,
} from './oportunidades.documents-ingestion.ts';
import { isResultPost, type DocumentLink } from './oportunidades.documents.ts';
import { oportunidades, oportunidadesIngestions, oportunidadesRaw } from './oportunidades.schema.ts';
import {
  COLLECTED_SOURCES,
  fetchSinterPosts,
  fetchTagPosts,
  type CollectedSource,
  type PublicationSource,
  type TagPosts,
  type WordPressPost,
} from './oportunidades.source.ts';
import { decodeHtmlEntities, toCleanOportunidade, type CleanOportunidade } from './oportunidades.transform.ts';

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const FETCH_BY_SOURCE: Record<CollectedSource, () => Promise<TagPosts>> = {
  oportunidades: fetchTagPosts,
  sinter: fetchSinterPosts,
};

type Collection = TagPosts & { source: PublicationSource; received: number };

type HashedPost = { post: WordPressPost; hash: string };

type ChangeCounts = { inserted: number; updated: number; unchanged: number };

type StoredPost = { hash: string; removed: boolean };

export type IngestionSummary = ChangeCounts & { received: number; removed: number; complete: boolean };

export function describeIngestion(s: IngestionSummary): string {
  const counts =
    `Ingestão concluída: ${s.received} recebidas, ${s.inserted} novas, ${s.updated} atualizadas, ` +
    `${s.unchanged} inalteradas, ${s.removed} removidas.`;
  return s.complete ? counts : `${counts} Coleta incompleta: remoções não foram marcadas.`;
}

export async function runIngestion(): Promise<IngestionSummary> {
  const [ingestion] = await db
    .insert(oportunidadesIngestions)
    .values({})
    .returning({ id: oportunidadesIngestions.id });
  if (!ingestion) throw new Error('O banco não devolveu o id da ingestão criada');

  const byId = eq(oportunidadesIngestions.id, ingestion.id);

  try {
    const collections = await collectSources();
    if (collections.every(({ posts }) => posts.length === 0)) {
      throw new Error('Coleta vazia: a API não devolveu nenhum post; nada foi alterado');
    }

    const complete = collections.every(({ posts, reportedTotal }) => posts.length >= reportedTotal);
    const documents = new Map(collections.flatMap(({ posts }) => posts.map((post) => [post, findPostDocuments(post)])));
    const readings = await readPendingDocuments([...documents.values()]);

    return await db.transaction(async (tx) => {
      await rejectEmptiedSources(tx, collections);

      await saveDocuments(tx, readings);

      const summary: IngestionSummary = { received: 0, inserted: 0, updated: 0, unchanged: 0, removed: 0, complete };
      for (const { source, posts, received } of collections) {
        const counts = await savePosts(tx, source, posts, ingestion.id);
        const ids = await internalIds(tx, source, posts);
        await markResults(tx, ids);
        await saveDocumentLinks(tx, linksById(ids, documents));
        summary.received += received;
        summary.inserted += counts.inserted;
        summary.updated += counts.updated;
        summary.unchanged += counts.unchanged;
        if (complete) summary.removed += await markRemoved(tx, source, posts.map((post) => post.id));
      }

      await tx
        .update(oportunidadesIngestions)
        .set({ status: 'sucesso', finishedAt: sql`clock_timestamp()`, ...summary })
        .where(byId);

      return summary;
    });
  } catch (error) {
    await db
      .update(oportunidadesIngestions)
      .set({ status: 'falha', finishedAt: sql`clock_timestamp()`, error: error instanceof Error ? error.message : String(error) })
      .where(byId);
    throw error;
  }
}

async function collectSources(): Promise<Collection[]> {
  const collections: Collection[] = [];
  for (const source of COLLECTED_SOURCES) {
    const { posts, reportedTotal } = await FETCH_BY_SOURCE[source]();
    collections.push({ source, posts: uniqueById(posts), received: posts.length, reportedTotal });
  }
  return collections;
}

async function rejectEmptiedSources(tx: Transaction, collections: Collection[]): Promise<void> {
  for (const { source, posts } of collections) {
    if (posts.length > 0) continue;
    const [current] = await tx
      .select({ id: oportunidades.id })
      .from(oportunidades)
      .where(and(isNull(oportunidades.removedAt), inArray(oportunidades.id, idsFrom(tx, source))))
      .limit(1);
    if (current) {
      throw new Error(`Coleta vazia: a fonte ${source} não devolveu nenhum post, mas tem publicações no banco; nada foi alterado`);
    }
  }
}

function idsFrom(tx: Transaction, source: PublicationSource) {
  return tx.select({ id: oportunidadesRaw.id }).from(oportunidadesRaw).where(eq(oportunidadesRaw.source, source));
}

async function internalIds(
  tx: Transaction,
  source: PublicationSource,
  posts: WordPressPost[],
): Promise<Map<number, WordPressPost>> {
  const rows = await tx
    .select({ id: oportunidadesRaw.id, wpId: oportunidadesRaw.wpId })
    .from(oportunidadesRaw)
    .where(and(eq(oportunidadesRaw.source, source), inArray(oportunidadesRaw.wpId, posts.map((post) => post.id))));
  const ids = new Map(rows.map((row) => [row.wpId, row.id]));
  return new Map(posts.map((post) => [ids.get(post.id)!, post]));
}

async function markResults(tx: Transaction, posts: Map<number, WordPressPost>): Promise<void> {
  if (posts.size === 0) return;

  const resultIds = [...posts].filter(([, post]) => isResultPost(decodeHtmlEntities(post.title.rendered))).map(([id]) => id);
  const marked = inArray(oportunidades.id, resultIds);
  await tx
    .update(oportunidades)
    .set({ isResult: sql`${marked}` })
    .where(and(inArray(oportunidades.id, [...posts.keys()]), sql`${oportunidades.isResult} <> (${marked})`));
}

function linksById(
  posts: Map<number, WordPressPost>,
  documents: Map<WordPressPost, { links: DocumentLink[] }>,
): Map<number, DocumentLink[]> {
  return new Map(Array.from(posts, ([id, post]) => [id, documents.get(post)!.links]));
}

async function savePosts(
  tx: Transaction,
  source: PublicationSource,
  posts: WordPressPost[],
  ingestionId: number,
): Promise<ChangeCounts> {
  const hashed = posts.map((post) => ({ post, hash: hashPost(post) }));
  const stored = await loadStoredPosts(tx, source, posts.map((post) => post.id));
  const { inserted, updated, unchanged } = classify(hashed, stored);

  await upsertPosts(tx, source, [...inserted, ...updated], ingestionId);

  return { inserted: inserted.length, updated: updated.length, unchanged: unchanged.length };
}

async function loadStoredPosts(tx: Transaction, source: PublicationSource, wpIds: number[]): Promise<Map<number, StoredPost>> {
  const rows = await tx
    .select({ wpId: oportunidadesRaw.wpId, hash: oportunidadesRaw.hash, removedAt: oportunidades.removedAt })
    .from(oportunidadesRaw)
    .leftJoin(oportunidades, eq(oportunidades.id, oportunidadesRaw.id))
    .where(and(eq(oportunidadesRaw.source, source), inArray(oportunidadesRaw.wpId, wpIds)));
  return new Map(rows.map((row) => [row.wpId, { hash: row.hash, removed: row.removedAt !== null }]));
}

function classify(posts: HashedPost[], storedPosts: Map<number, StoredPost>) {
  const inserted: HashedPost[] = [];
  const updated: HashedPost[] = [];
  const unchanged: HashedPost[] = [];
  for (const item of posts) {
    const stored = storedPosts.get(item.post.id);
    if (stored === undefined) inserted.push(item);
    else if (stored.hash !== item.hash || stored.removed) updated.push(item);
    else unchanged.push(item);
  }
  return { inserted, updated, unchanged };
}

async function upsertPosts(
  tx: Transaction,
  source: PublicationSource,
  posts: HashedPost[],
  ingestionId: number,
): Promise<void> {
  if (posts.length === 0) return;

  const saved = await tx
    .insert(oportunidadesRaw)
    .values(posts.map(({ post, hash }) => ({ source, wpId: post.id, payload: post, hash, ingestionId })))
    .onConflictDoUpdate({
      target: [oportunidadesRaw.source, oportunidadesRaw.wpId],
      set: {
        payload: sql`excluded.payload`,
        hash: sql`excluded.hash`,
        collectedAt: sql`now()`,
        ingestionId: sql`excluded.ingestao_id`,
      },
    })
    .returning({ id: oportunidadesRaw.id, wpId: oportunidadesRaw.wpId });
  const ids = new Map(saved.map((row) => [row.wpId, row.id]));

  const rows = posts.map(({ post }) => ({ ...toCleanOportunidade(post), id: ids.get(post.id)! }));
  await upsertOportunidades(tx, rows, { restore: true });
}

export async function upsertOportunidades(
  tx: Transaction,
  rows: CleanOportunidade[],
  { restore }: { restore: boolean },
): Promise<void> {
  if (rows.length === 0) return;

  await tx
    .insert(oportunidades)
    .values(rows.map((row) => ({ ...row, isResult: isResultPost(row.title) })))
    .onConflictDoUpdate({
      target: oportunidades.id,
      set: {
        title: sql`excluded.titulo`,
        link: sql`excluded.link`,
        publishedAt: sql`excluded.publicada_em`,
        modifiedAt: sql`excluded.modificada_em`,
        contentHtml: sql`excluded.conteudo_html`,
        contentText: sql`excluded.conteudo_texto`,
        isResult: sql`excluded.eh_resultado`,
        updatedAt: sql`now()`,
        ...(restore ? { removedAt: sql`null` } : {}),
      },
    });
}

async function markRemoved(tx: Transaction, source: PublicationSource, receivedWpIds: number[]): Promise<number> {
  const missing = tx
    .select({ id: oportunidadesRaw.id })
    .from(oportunidadesRaw)
    .where(and(eq(oportunidadesRaw.source, source), notInArray(oportunidadesRaw.wpId, receivedWpIds)));
  const removed = await tx
    .update(oportunidades)
    .set({ removedAt: sql`now()`, updatedAt: sql`now()` })
    .where(and(isNull(oportunidades.removedAt), inArray(oportunidades.id, missing)))
    .returning({ id: oportunidades.id });
  return removed.length;
}

function uniqueById(posts: WordPressPost[]): WordPressPost[] {
  return [...new Map(posts.map((post) => [post.id, post])).values()];
}

export function hashPost(post: WordPressPost): string {
  return createHash('sha256').update(JSON.stringify(post)).digest('hex');
}
