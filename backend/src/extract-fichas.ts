import { relinkPublications, runExtraction } from './modules/oportunidades/oportunidades.fichas-job.ts';
import { aiConfigFromEnv, createAiClient } from './shared/ai-client.ts';
import { closeConnection } from './shared/db.ts';
import { requiredPositiveNumber } from './shared/env.ts';

const CONCURRENCY = 3;
const DEFAULT_LIMIT = 50;

try {
  if (!process.env.AI_API_KEY) {
    console.warn('AI_API_KEY não definida: as fichas não serão extraídas. Só as ligações entre publicações serão refeitas.');
    await relinkPublications();
  } else {
    const config = aiConfigFromEnv();
    const limit = process.env.FICHAS_LIMIT ? requiredPositiveNumber('FICHAS_LIMIT') : DEFAULT_LIMIT;
    const { saved, failed, pending, usage } = await runExtraction({
      client: createAiClient(config),
      model: config.model,
      limit,
      concurrency: CONCURRENCY,
    });
    console.log(
      `Fichas extraídas: ${saved} gravadas, ${failed} com falha, ${pending} pendentes (limite de ${limit} por execução). ` +
        `Tokens: ${usage.inputTokens} de entrada (${usage.cachedInputTokens} em cache), ${usage.outputTokens} de saída.`,
    );
  }
} catch (error) {
  console.error('Extração de fichas falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
