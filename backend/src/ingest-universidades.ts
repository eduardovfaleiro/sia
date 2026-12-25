import { describeConveniosIngestion, runConveniosIngestion } from './modules/universidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  console.log(describeConveniosIngestion(await runConveniosIngestion()));
} catch (error) {
  console.error('Ingestão dos convênios falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
