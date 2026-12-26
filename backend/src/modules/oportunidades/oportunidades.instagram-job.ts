import type { AiClient } from '../../shared/ai-client.ts';
import { InstagramRejectedError, type InstagramClient } from '../../shared/instagram-client.ts';
import { buildCaption, writeOpening, type PostableOportunidade } from './oportunidades.instagram-caption.ts';
import {
  claimPublication,
  countPosts,
  countPostsToday,
  failPost,
  findUnpostedOportunidades,
  finishPost,
  startPost,
} from './oportunidades.instagram-store.ts';

const MAX_FAILURES = 2;

export type InstagramRun = {
  instagram: InstagramClient;
  ai: AiClient | null;
  siteUrl: string;
  since: string;
  dailyLimit: number;
  initialPosts: number;
};
export type InstagramSummary = { published: number; failed: number; uncertain: number };

type Outcome = keyof InstagramSummary | 'skipped';

export async function publishNewOportunidades(run: InstagramRun): Promise<InstagramSummary> {
  const summary: InstagramSummary = { published: 0, failed: 0, uncertain: 0 };
  const available = run.dailyLimit - (await countPostsToday());
  const alreadyPosted = await countPosts();

  for (const oportunidade of await findUnpostedOportunidades()) {
    if (summary.published >= available || summary.uncertain > 0 || summary.failed >= MAX_FAILURES) break;
    const isNew = oportunidade.publishedAt >= run.since;
    const fillsProfile = alreadyPosted + summary.published < run.initialPosts;
    if (!isNew && !fillsProfile) continue;
    const outcome = await publishOne(run, oportunidade);
    if (outcome !== 'skipped') summary[outcome]++;
  }
  return summary;
}

async function publishOne({ instagram, ai, siteUrl }: InstagramRun, oportunidade: PostableOportunidade): Promise<Outcome> {
  const { id } = oportunidade;
  await startPost(id);

  let containerId: string;
  try {
    const caption = buildCaption(oportunidade, await writeOpening(ai, oportunidade));
    containerId = await instagram.prepare({
      kind: 'post',
      imageUrl: `${siteUrl}/oportunidades/${id}/instagram.jpg`,
      caption,
    });
  } catch (error) {
    return recordFailure(id, error);
  }

  if (!(await claimPublication(id))) return 'skipped';

  let mediaId: string;
  try {
    mediaId = await instagram.publish(containerId);
  } catch (error) {
    if (error instanceof InstagramRejectedError) return recordFailure(id, error);
    console.warn(`Não dá para saber se a oportunidade ${id} saiu no Instagram: ${messageOf(error)}. Confira no perfil.`);
    return 'uncertain';
  }
  await finishPost(id, mediaId);
  return 'published';
}

async function recordFailure(id: number, error: unknown): Promise<Outcome> {
  console.warn(`A oportunidade ${id} não saiu no Instagram: ${messageOf(error)}`);
  await failPost(id, messageOf(error));
  return 'failed';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
