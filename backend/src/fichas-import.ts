import { parseArgs } from 'node:util';
import { importFichas } from './modules/oportunidades/oportunidades.fichas-files.ts';
import { closeConnection } from './shared/db.ts';

const usage = 'Uso: npm run fichas:import -- <pasta> --model <modelo> [--replace]';

try {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { model: { type: 'string' }, replace: { type: 'boolean' } } });
  const [directory] = positionals;
  if (!directory || !values.model) throw new Error(usage);

  const { saved, alreadySaved, refused, unanswered } = await importFichas(directory, values.model, { replace: values.replace });
  console.log(
    `Importação concluída: ${saved} gravadas, ${alreadySaved} já estavam gravadas, ${refused.length} recusadas ` +
      `(veja recusadas.json), ${unanswered} sem resposta.`,
  );
} catch (error) {
  console.error('Importação de fichas falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
