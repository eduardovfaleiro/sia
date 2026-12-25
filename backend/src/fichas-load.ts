import { loadFichas } from './modules/oportunidades/oportunidades.fichas-transfer.ts';
import { closeConnection } from './shared/db.ts';

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error('Uso: npm run fichas:load -- <arquivo.jsonl>');

  const { saved, stale, alreadySaved, changed, missing, refused } = await loadFichas(file);
  for (const { source, wpId, reasons } of refused) console.warn(`Recusada ${source} ${wpId}: ${reasons.join('; ')}`);
  console.log(
    `Carga concluída: ${saved} gravadas, ${stale} gravadas para refazer (fontes diferentes), ` +
      `${alreadySaved} já estavam gravadas, ${changed} puladas porque a publicação mudou, ` +
      `${missing} sem publicação no banco, ${refused.length} recusadas.`,
  );
} catch (error) {
  console.error('Carga das fichas falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
