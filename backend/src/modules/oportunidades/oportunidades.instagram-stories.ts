import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { InstagramRejectedError, type InstagramClient } from '../../shared/instagram-client.ts';
import type { InstagramSummary } from './oportunidades.instagram-job.ts';
import { instagramNotices, oportunidadesAi } from './oportunidades.schema.ts';

const EARLY_NOTICE_DAYS = 3;
const MAX_IDS = 10;

export type StoryTarget = { instagram: InstagramClient; siteUrl: string };
type Notice = { deadline: string; daysBefore: number; ids: number[] };

const daysLeft = sql<number>`${oportunidadesAi.deadline} - (now() at time zone 'America/Sao_Paulo')::date`;
const daysBefore = sql<number>`case when ${daysLeft} = 1 then 1 else ${sql.raw(String(EARLY_NOTICE_DAYS))} end`;

export async function publishDeadlineStories(target: StoryTarget): Promise<InstagramSummary> {
  const summary: InstagramSummary = { published: 0, failed: 0, uncertain: 0 };
  for (const notice of await findDueNotices()) {
    const outcome = await publishStory(target, notice.ids, () => claimNotice(notice));
    if (outcome.status === 'published') await finishNotice(notice, outcome.mediaId);
    if (outcome.status === 'failed') await releaseNotice(notice);
    if (outcome.status !== 'skipped') summary[outcome.status]++;
  }
  return summary;
}

export async function publishStoriesNow(target: StoryTarget, ids: number[]): Promise<InstagramSummary> {
  const summary: InstagramSummary = { published: 0, failed: 0, uncertain: 0 };
  for (const id of ids) {
    const outcome = await publishStory(target, [id], async () => true);
    if (outcome.status !== 'skipped') summary[outcome.status]++;
  }
  return summary;
}

type Outcome = { status: 'published'; mediaId: string } | { status: 'failed' | 'uncertain' | 'skipped' };

async function publishStory(
  { instagram, siteUrl }: StoryTarget,
  ids: number[],
  claim: () => Promise<boolean>,
): Promise<Outcome> {
  const imageUrl = `${siteUrl}/instagram/story.jpg?ids=${ids.join(',')}`;
  let publishing = false;
  try {
    const containerId = await instagram.prepare({ kind: 'story', imageUrl });
    if (!(await claim())) return { status: 'skipped' };
    publishing = true;
    return { status: 'published', mediaId: await instagram.publish(containerId) };
  } catch (error) {
    const uncertain = publishing && !(error instanceof InstagramRejectedError);
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`Story de ${ids.join(', ')} ${uncertain ? 'pode não ter saído, confira no perfil' : 'não saiu'}: ${reason}`);
    return { status: uncertain ? 'uncertain' : 'failed' };
  }
}

async function findDueNotices(): Promise<Notice[]> {
  const rows = await db
    .select({ id: oportunidadesAi.id, deadline: oportunidadesAi.deadline, daysBefore })
    .from(oportunidadesAi)
    .leftJoin(
      instagramNotices,
      and(eq(instagramNotices.deadline, oportunidadesAi.deadline), eq(instagramNotices.daysBefore, daysBefore)),
    )
    .where(
      and(
        eq(oportunidadesAi.status, 'aberta'),
        ne(oportunidadesAi.kind, 'nao_processadas'),
        sql`${daysLeft} between 1 and ${EARLY_NOTICE_DAYS}`,
        isNull(instagramNotices.deadline),
      ),
    )
    .orderBy(oportunidadesAi.deadline, oportunidadesAi.id);

  const notices = new Map<string, Notice>();
  for (const { id, deadline, daysBefore: days } of rows) {
    if (!deadline) continue;
    const notice = notices.get(deadline) ?? { deadline, daysBefore: days, ids: [] };
    if (notice.ids.length < MAX_IDS) notice.ids.push(id);
    notices.set(deadline, notice);
  }
  return [...notices.values()];
}

const same = ({ deadline, daysBefore: days }: Notice) =>
  and(eq(instagramNotices.deadline, deadline), eq(instagramNotices.daysBefore, days));

async function claimNotice({ deadline, daysBefore: days }: Notice): Promise<boolean> {
  const claimed = await db
    .insert(instagramNotices)
    .values({ deadline, daysBefore: days })
    .onConflictDoNothing()
    .returning({ deadline: instagramNotices.deadline });
  return claimed.length > 0;
}

async function finishNotice(notice: Notice, mediaId: string): Promise<void> {
  await db.update(instagramNotices).set({ mediaId }).where(same(notice));
}

async function releaseNotice(notice: Notice): Promise<void> {
  await db.delete(instagramNotices).where(and(same(notice), isNull(instagramNotices.mediaId)));
}
