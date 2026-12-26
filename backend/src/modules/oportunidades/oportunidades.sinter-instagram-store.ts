import { and, desc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import type { InstagramMedia } from '../../shared/instagram-reader.ts';
import { hashPost, upsertOportunidades, type Transaction } from './oportunidades.ingestion.ts';
import {
  oportunidades,
  oportunidadesDetails,
  oportunidadesIngestions,
  oportunidadesRaw,
  sinterInstagramPosts,
} from './oportunidades.schema.ts';
import type { KnownPublication } from './oportunidades.sinter-instagram-reading.ts';
import { COLLECTED_SOURCES, type WordPressPost } from './oportunidades.source.ts';
import { toCleanOportunidade } from './oportunidades.transform.ts';

const EXCERPT_CHARS = 300;

const brasiliaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

const publicationColumns = {
  id: oportunidades.id,
  title: oportunidades.title,
  publishedAt: oportunidades.publishedAt,
  text: oportunidades.contentText,
  deadline: oportunidadesDetails.deadline,
  summary: oportunidadesDetails.summary,
};

type PublicationRow = {
  id: number;
  title: string;
  publishedAt: Date;
  text: string;
  deadline: string | null;
  summary: string | null;
};

export function toDay(date: Date): string {
  return brasiliaDay.format(date);
}

export function toKnownPublication({ id, title, publishedAt, text, deadline, summary }: PublicationRow): KnownPublication {
  return { id, title, publishedAt: toDay(publishedAt), deadline, summary: summary ?? (text.slice(0, EXCERPT_CHARS) || null) };
}

function selectPublications() {
  return db
    .select(publicationColumns)
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .leftJoin(oportunidadesDetails, eq(oportunidadesDetails.opportunityId, oportunidades.id));
}

const current = and(isNull(oportunidades.removedAt), eq(oportunidades.isResult, false));

export async function findKnownPublications(): Promise<KnownPublication[]> {
  const rows = await selectPublications()
    .where(
      and(
        current,
        or(
          gte(oportunidades.publishedAt, sql`now() - interval '12 months'`),
          gte(oportunidadesDetails.deadline, sql`(now() at time zone 'America/Sao_Paulo')::date`),
        ),
      ),
    )
    .orderBy(desc(oportunidades.publishedAt), desc(oportunidades.id));
  return rows.map(toKnownPublication);
}

export async function findAnalyzedMediaIds(mediaIds: string[]): Promise<Set<string>> {
  if (mediaIds.length === 0) return new Set();
  const rows = await db
    .select({ mediaId: sinterInstagramPosts.mediaId })
    .from(sinterInstagramPosts)
    .where(inArray(sinterInstagramPosts.mediaId, mediaIds));
  return new Set(rows.map((row) => row.mediaId));
}

export async function findLastIngestionId(): Promise<number> {
  const [ingestion] = await db
    .select({ id: oportunidadesIngestions.id })
    .from(oportunidadesIngestions)
    .where(eq(oportunidadesIngestions.status, 'sucesso'))
    .orderBy(desc(oportunidadesIngestions.id))
    .limit(1);
  if (!ingestion) {
    throw new Error('Nenhuma ingestão com sucesso no banco: rode a ingestão do site antes de ler o Instagram');
  }
  return ingestion.id;
}

export async function saveDiscardedPost(
  media: InstagramMedia,
  status: 'repetida' | 'irrelevante',
  opportunityId: number | null,
): Promise<void> {
  await db.insert(sinterInstagramPosts).values({ ...toMemory(media), status, opportunityId });
}

export async function saveNewPublication(
  media: InstagramMedia,
  { title, transcription }: { title: string; transcription: string },
  ingestionId: number,
): Promise<KnownPublication> {
  return db.transaction(async (tx) => {
    const memoryId = await nextMemoryId(tx);
    const post = toWordPressPost(memoryId, media, title, transcription);
    const [raw] = await tx
      .insert(oportunidadesRaw)
      .values({ source: 'instagram', wpId: memoryId, payload: post, hash: hashPost(post), ingestionId })
      .returning({ id: oportunidadesRaw.id });
    const clean = { ...toCleanOportunidade(post), id: raw!.id };
    await upsertOportunidades(tx, [clean], { restore: true });
    await tx
      .insert(sinterInstagramPosts)
      .values({ id: memoryId, ...toMemory(media), status: 'adicionada', opportunityId: clean.id });
    return toKnownPublication({ ...clean, text: clean.contentText, deadline: null, summary: null });
  });
}

export async function findRecentInstagramPublications(): Promise<KnownPublication[]> {
  const rows = await selectPublications()
    .where(
      and(
        current,
        eq(oportunidadesRaw.source, 'instagram'),
        gte(oportunidades.publishedAt, sql`now() - interval '60 days'`),
      ),
    )
    .orderBy(oportunidades.publishedAt, oportunidades.id);
  return rows.map(toKnownPublication);
}

export async function findUncomparedSitePublications(instagramId: number): Promise<KnownPublication[]> {
  const comparedUntil = sql`(
    select coalesce(m.comparada_ate, o.criado_em)
    from oportunidades_sinter_instagram m
    join oportunidades o on o.id = m.oportunidade_id
    where m.situacao = 'adicionada' and m.oportunidade_id = ${instagramId}
  )`;
  const rows = await selectPublications()
    .where(
      and(
        current,
        inArray(oportunidadesRaw.source, [...COLLECTED_SOURCES]),
        sql`${oportunidades.createdAt} > ${comparedUntil}`,
      ),
    )
    .orderBy(oportunidades.createdAt, oportunidades.id);
  return rows.map(toKnownPublication);
}

export async function saveComparison(instagramId: number, comparedIds: number[]): Promise<void> {
  const latest = db
    .select({ createdAt: sql`max(${oportunidades.createdAt})` })
    .from(oportunidades)
    .where(inArray(oportunidades.id, comparedIds));
  await db
    .update(sinterInstagramPosts)
    .set({ comparedUntil: sql`(${latest})` })
    .where(eq(sinterInstagramPosts.opportunityId, instagramId));
}

export async function replaceWithSitePublication(instagramId: number, siteId: number): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(sinterInstagramPosts)
      .set({ status: 'repetida', opportunityId: siteId })
      .where(and(eq(sinterInstagramPosts.status, 'adicionada'), eq(sinterInstagramPosts.opportunityId, instagramId)));
    await tx
      .update(oportunidades)
      .set({ removedAt: sql`now()`, updatedAt: sql`now()` })
      .where(eq(oportunidades.id, instagramId));
    await tx.update(oportunidades).set({ principalId: null }).where(eq(oportunidades.principalId, instagramId));
  });
}

async function nextMemoryId(tx: Transaction): Promise<number> {
  const { rows } = await tx.execute<{ id: number }>(
    sql`select nextval(pg_get_serial_sequence('oportunidades_sinter_instagram', 'id'))::int as id`,
  );
  return rows[0]!.id;
}

function toMemory({ id, permalink, caption, publishedAt }: InstagramMedia) {
  return { mediaId: id, link: permalink, caption, publishedAt };
}

function toWordPressPost(id: number, media: InstagramMedia, title: string, transcription: string): WordPressPost {
  const date = media.publishedAt.toISOString().slice(0, 19);
  return {
    id,
    date_gmt: date,
    modified_gmt: date,
    link: media.permalink,
    title: { rendered: escapeHtml(title) },
    content: { rendered: toParagraphs(`${media.caption}\n\n${transcription}`) },
  };
}

function toParagraphs(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\r?\n/g, '<br>')}</p>`)
    .join('');
}

const HTML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]!);
}
