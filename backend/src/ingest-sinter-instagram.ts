import { runSinterInstagram, type PostDecision } from './modules/oportunidades/oportunidades.sinter-instagram.ts';
import { findRepeated, readInstagramPost } from './modules/oportunidades/oportunidades.sinter-instagram-reading.ts';
import { aiConfigFromEnv, createAiClient } from './shared/ai-client.ts';
import { closeConnection } from './shared/db.ts';
import { requiredEnv } from './shared/env.ts';
import { createInstagramReader, downloadImage } from './shared/instagram-reader.ts';

try {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!token || !process.env.AI_API_KEY) {
    console.warn('INSTAGRAM_ACCESS_TOKEN ou AI_API_KEY não definido: o Instagram da SINTER não será lido.');
  } else {
    const dryRun = process.env.SINTER_INSTAGRAM_DRY_RUN === 'true';
    const summary = await runSinterInstagram({
      reader: createInstagramReader({ token, accountId: requiredEnv('INSTAGRAM_ACCOUNT_ID') }),
      username: requiredEnv('SINTER_INSTAGRAM_USERNAME'),
      ai: createAiClient(aiConfigFromEnv()),
      readPost: readInstagramPost,
      findRepeated,
      downloadImage,
      dryRun,
    });
    if (dryRun) {
      console.log('Simulação: nada foi gravado.');
      for (const decision of summary.decisions) console.log(describeDecision(decision));
    }
    const { fetched, alreadyAnalyzed, added, repeated, irrelevant, replaced, failed, usage } = summary;
    console.log(
      `Instagram da SINTER: ${fetched} posts, ${alreadyAnalyzed} já analisados, ${added} adicionados, ` +
        `${repeated} repetidos, ${irrelevant} irrelevantes, ${replaced} trocados pela publicação do site, ` +
        `${failed} com falha. Tokens: ${usage.inputTokens} de entrada (${usage.cachedInputTokens} em cache), ` +
        `${usage.outputTokens} de saída.`,
    );
    if (failed > 0) process.exitCode = 1;
  }
} catch (error) {
  console.error('Leitura do Instagram da SINTER falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}

function describeDecision({ title, status, duplicateOf, duplicateOfTitle, link }: PostDecision): string {
  const original = duplicateOf === null ? '' : ` de "${duplicateOfTitle}" (id ${duplicateOf})`;
  return `- [${status}${original}] ${title} (${link})`;
}
