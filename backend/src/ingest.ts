import { runIngestion } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

try {
  const s = await runIngestion();
  console.log(
    `Ingestão concluída: ${s.received} recebidas, ${s.inserted} novas, ${s.updated} atualizadas, ` +
      `${s.unchanged} inalteradas, ${s.removed} removidas.`,
  );
  if (!s.complete) console.warn('Coleta incompleta: remoções não foram marcadas nesta execução.');
} catch (error) {
  console.error('Ingestão falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
