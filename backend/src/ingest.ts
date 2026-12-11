// Ponto de entrada do job de ingestão: npm run ingest
import { runIngestion } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  await runIngestion();
  console.log('Ingestão concluída com sucesso.');
} catch (error) {
  console.error('Ingestão falhou:', error);
  // Código de saída diferente de 0: quem agendar o job (cron, EventBridge) consegue detectar a falha.
  process.exitCode = 1;
} finally {
  // Sem fechar o pool, as conexões abertas mantêm o processo vivo e o script nunca termina.
  await closeConnection();
}
