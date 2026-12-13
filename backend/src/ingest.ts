import { describeIngestion, runIngestion } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  console.log(describeIngestion(await runIngestion()));
} catch (error) {
  console.error('Ingestão falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
