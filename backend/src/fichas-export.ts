import { parseArgs } from 'node:util';
import { exportFichas } from './modules/oportunidades/oportunidades.fichas-files.ts';
import { closeConnection } from './shared/db.ts';

const usage = 'Uso: npm run fichas:export -- <pasta> [--limit N] [--batch 10]';

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { limit: { type: 'string' }, batch: { type: 'string', default: '10' } },
  });
  const [directory] = positionals;
  const limit = values.limit === undefined ? Infinity : Number(values.limit);
  const batch = Number(values.batch);
  if (!directory || !(limit > 0) || !(Number.isInteger(batch) && batch > 0)) throw new Error(usage);

  const summary = await exportFichas(directory, { limit, batch });
  console.log(
    `Exportação concluída: ${summary.publications} publicações em ${summary.batches} lotes, ` +
      `${summary.characters} caracteres, ${summary.truncated} com texto cortado pelos limites.`,
  );
} catch (error) {
  console.error('Exportação de fichas falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
