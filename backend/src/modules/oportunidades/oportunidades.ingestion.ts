import { createHash } from 'node:crypto';
import { and, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidades, oportunidadesIngestions, oportunidadesRaw } from './oportunidades.schema.ts';
import { fetchTagPosts, type WordPressPost } from './oportunidades.source.ts';
import { toCleanOportunidade, type CleanOportunidade } from './oportunidades.transform.ts';

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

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
    const { posts, reportedTotal } = await fetchTagPosts();
    const unique = uniqueById(posts);
    if (unique.length === 0) throw new Error('Coleta vazia: a API não devolveu nenhum post; nada foi alterado');

    const complete = unique.length >= reportedTotal;

    return await db.transaction(async (tx) => {
      const counts = await savePosts(tx, unique, ingestion.id);
      const removed = complete ? await markRemoved(tx, unique.map((post) => post.id)) : 0;
      const summary: IngestionSummary = { received: posts.length, ...counts, removed, complete };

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

async function savePosts(tx: Transaction, posts: WordPressPost[], ingestionId: number): Promise<ChangeCounts> {
  const hashed = posts.map((post) => ({ post, hash: hashPost(post) }));
  const stored = await loadStoredPosts(tx, posts.map((post) => post.id));
  const { inserted, updated, unchanged } = classify(hashed, stored);

  await upsertPosts(tx, [...inserted, ...updated], ingestionId);

  return { inserted: inserted.length, updated: updated.length, unchanged: unchanged.length };
}

async function loadStoredPosts(tx: Transaction, ids: number[]): Promise<Map<number, StoredPost>> {
  const rows = await tx
    .select({ wpId: oportunidadesRaw.wpId, hash: oportunidadesRaw.hash, removedAt: oportunidades.removedAt })
    .from(oportunidadesRaw)
    .leftJoin(oportunidades, eq(oportunidades.id, oportunidadesRaw.wpId))
    .where(inArray(oportunidadesRaw.wpId, ids));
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

async function upsertPosts(tx: Transaction, posts: HashedPost[], ingestionId: number): Promise<void> {
  if (posts.length === 0) return;

  await tx
    .insert(oportunidadesRaw)
    .values(posts.map(({ post, hash }) => ({ wpId: post.id, payload: post, hash, ingestionId })))
    .onConflictDoUpdate({
      target: oportunidadesRaw.wpId,
      set: {
        payload: sql`excluded.payload`,
        hash: sql`excluded.hash`,
        collectedAt: sql`now()`,
        ingestionId: sql`excluded.ingestao_id`,
      },
    });

  await upsertOportunidades(tx, posts.map(({ post }) => toCleanOportunidade(post)), { restore: true });
}

export async function upsertOportunidades(
  tx: Transaction,
  rows: CleanOportunidade[],
  { restore }: { restore: boolean },
): Promise<void> {
  if (rows.length === 0) return;

  await tx
    .insert(oportunidades)
    .values(rows)
    .onConflictDoUpdate({
      target: oportunidades.id,
      set: {
        title: sql`excluded.titulo`,
        link: sql`excluded.link`,
        publishedAt: sql`excluded.publicada_em`,
        modifiedAt: sql`excluded.modificada_em`,
        contentHtml: sql`excluded.conteudo_html`,
        contentText: sql`excluded.conteudo_texto`,
        updatedAt: sql`now()`,
        ...(restore ? { removedAt: sql`null` } : {}),
      },
    });
}

async function markRemoved(tx: Transaction, receivedIds: number[]): Promise<number> {
  const removed = await tx
    .update(oportunidades)
    .set({ removedAt: sql`now()`, updatedAt: sql`now()` })
    .where(and(isNull(oportunidades.removedAt), notInArray(oportunidades.id, receivedIds)))
    .returning({ id: oportunidades.id });
  return removed.length;
}

function uniqueById(posts: WordPressPost[]): WordPressPost[] {
  return [...new Map(posts.map((post) => [post.id, post])).values()];
}

function hashPost(post: WordPressPost): string {
  return createHash('sha256').update(JSON.stringify(post)).digest('hex');
}
