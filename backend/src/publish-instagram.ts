import { publishNewOportunidades, type InstagramSummary } from './modules/oportunidades/oportunidades.instagram-job.ts';
import { publishDeadlineStories, publishStoriesNow } from './modules/oportunidades/oportunidades.instagram-stories.ts';
import { aiConfigFromEnv, createAiClient } from './shared/ai-client.ts';
import { closeConnection } from './shared/db.ts';
import { requiredEnv, requiredList, requiredPositiveNumber } from './shared/env.ts';
import { createInstagramClient } from './shared/instagram-client.ts';

try {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token) {
    console.warn('INSTAGRAM_ACCESS_TOKEN não definido: nada será publicado no Instagram.');
  } else {
    const target = {
      instagram: createInstagramClient({ token, accountId: requiredEnv('INSTAGRAM_ACCOUNT_ID') }),
      siteUrl: requiredEnv('INSTAGRAM_SITE_URL').replace(/\/+$/, ''),
    };
    if (process.env.INSTAGRAM_STORY_IDS) {
      report('stories', await publishStoriesNow(target, requiredList('INSTAGRAM_STORY_IDS').map(toId)));
    } else {
      const posts = await publishNewOportunidades({
        ...target,
        since: requiredEnv('INSTAGRAM_SINCE'),
        dailyLimit: requiredPositiveNumber('INSTAGRAM_DAILY_LIMIT'),
        initialPosts: requiredPositiveNumber('INSTAGRAM_INITIAL_POSTS'),
        ai: process.env.AI_API_KEY ? createAiClient(aiConfigFromEnv()) : null,
      });
      report('posts', posts);
      report('stories', await publishDeadlineStories(target));
    }
  }
} catch (error) {
  console.error('Publicação no Instagram falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}

function toId(value: string): number {
  if (!/^\d+$/.test(value)) throw new Error(`Id de oportunidade inválido: ${value}`);
  return Number(value);
}

function report(what: string, { published, failed, uncertain }: InstagramSummary): void {
  console.log(`Instagram, ${what}: ${published} publicados, ${failed} com falha, ${uncertain} para conferir no perfil.`);
  if (failed + uncertain > 0) process.exitCode = 1;
}
