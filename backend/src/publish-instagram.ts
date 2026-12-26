import { publishNewOportunidades } from './modules/oportunidades/oportunidades.instagram-job.ts';
import { aiConfigFromEnv, createAiClient } from './shared/ai-client.ts';
import { closeConnection } from './shared/db.ts';
import { requiredEnv, requiredPositiveNumber } from './shared/env.ts';
import { createInstagramClient } from './shared/instagram-client.ts';

try {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token) {
    console.warn('INSTAGRAM_ACCESS_TOKEN não definido: nada será publicado no Instagram.');
  } else {
    const { published, failed, uncertain } = await publishNewOportunidades({
      instagram: createInstagramClient({ token, accountId: requiredEnv('INSTAGRAM_ACCOUNT_ID') }),
      siteUrl: requiredEnv('INSTAGRAM_SITE_URL').replace(/\/+$/, ''),
      since: requiredEnv('INSTAGRAM_SINCE'),
      dailyLimit: requiredPositiveNumber('INSTAGRAM_DAILY_LIMIT'),
      initialPosts: requiredPositiveNumber('INSTAGRAM_INITIAL_POSTS'),
      ai: process.env.AI_API_KEY ? createAiClient(aiConfigFromEnv()) : null,
    });
    console.log(`Instagram: ${published} publicadas, ${failed} com falha, ${uncertain} para conferir no perfil.`);
    if (failed + uncertain > 0) process.exitCode = 1;
  }
} catch (error) {
  console.error('Publicação no Instagram falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
