import { and, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import type { PostableOportunidade } from './oportunidades.instagram-caption.ts';
import { stillRelevant } from './oportunidades.repository.ts';
import { instagramPosts, oportunidadesAi } from './oportunidades.schema.ts';

const sent = inArray(instagramPosts.status, ['publicando', 'publicada']);

export type UnpostedOportunidade = PostableOportunidade & { publishedAt: string };

export async function countPosts(): Promise<number> {
  return db.$count(instagramPosts, sent);
}

export async function countPostsToday(): Promise<number> {
  const today = sql`(now() at time zone 'America/Sao_Paulo')::date`;
  return db.$count(
    instagramPosts,
    and(
      sent,
      sql`(${instagramPosts.startedAt} at time zone 'America/Sao_Paulo')::date = ${today}`,
    ),
  );
}

export async function findUnpostedOportunidades(): Promise<UnpostedOportunidade[]> {
  const rows = await db
    .select({
      id: oportunidadesAi.id,
      publishedAt: oportunidadesAi.publishedAt,
      title: oportunidadesAi.title,
      kind: oportunidadesAi.kind,
      summary: oportunidadesAi.summary,
      deadline: oportunidadesAi.deadline,
      countries: oportunidadesAi.countries,
      scholarship: oportunidadesAi.scholarship,
      benefits: oportunidadesAi.benefits,
      eligibility: oportunidadesAi.eligibility,
    })
    .from(oportunidadesAi)
    .leftJoin(instagramPosts, eq(instagramPosts.opportunityId, oportunidadesAi.id))
    .where(
      and(
        ne(oportunidadesAi.kind, 'nao_processadas'),
        stillRelevant,
        or(isNull(instagramPosts.status), inArray(instagramPosts.status, ['preparando', 'falha'])),
      ),
    )
    .orderBy(
      sql`${instagramPosts.status} is not null`,
      sql`${oportunidadesAi.deadline} asc nulls last`,
      oportunidadesAi.publishedAt,
      oportunidadesAi.id,
    );

  return rows.flatMap(({ kind, ...row }) =>
    kind === 'nao_processadas'
      ? []
      : [{ ...row, kind, summary: row.summary ?? row.title, countries: row.countries ?? [], benefits: row.benefits ?? [] }],
  );
}

export async function startPost(opportunityId: number): Promise<void> {
  const fresh = { status: 'preparando' as const, startedAt: sql`now()`, error: null };
  await db
    .insert(instagramPosts)
    .values({ opportunityId, status: 'preparando' })
    .onConflictDoUpdate({
      target: instagramPosts.opportunityId,
      set: fresh,
      setWhere: inArray(instagramPosts.status, ['preparando', 'falha']),
    });
}

export async function claimPublication(opportunityId: number): Promise<boolean> {
  const claimed = await db
    .update(instagramPosts)
    .set({ status: 'publicando' })
    .where(and(eq(instagramPosts.opportunityId, opportunityId), eq(instagramPosts.status, 'preparando')))
    .returning({ id: instagramPosts.opportunityId });
  return claimed.length > 0;
}

export async function finishPost(opportunityId: number, mediaId: string): Promise<void> {
  await db
    .update(instagramPosts)
    .set({ status: 'publicada', mediaId, publishedAt: sql`now()` })
    .where(eq(instagramPosts.opportunityId, opportunityId));
}

export async function failPost(opportunityId: number, error: string): Promise<void> {
  await db
    .update(instagramPosts)
    .set({ status: 'falha', error })
    .where(eq(instagramPosts.opportunityId, opportunityId));
}
