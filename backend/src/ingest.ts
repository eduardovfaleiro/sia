import { runIngestion } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  await runIngestion();
  console.log('Ingestão concluída com sucesso.');
} catch (error) {
  console.error('Ingestão falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
