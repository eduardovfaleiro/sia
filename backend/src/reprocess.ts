import { describeReprocessing, runReprocessing } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  console.log(describeReprocessing(await runReprocessing()));
} catch (error) {
  console.error('Reprocessamento falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
