import { describeIngestion, runIngestion } from './modules/oportunidades/index.ts';
import { config } from './shared/config.ts';
import { closeConnection } from './shared/db.ts';
import { runPeriodically } from './shared/run-periodically.ts';

console.log(`Agendador iniciado: ingestão a cada ${config.ingestIntervalMinutes} min.`);

const stop = runPeriodically(
  async () => console.log(describeIngestion(await runIngestion())),
  config.ingestIntervalMinutes * 60_000,
  (error) => console.error('Ingestão falhou:', error),
);

async function shutdown() {
  console.log('Agendador parando: esperando a ingestão em andamento terminar.');
  await stop();
  await closeConnection();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
