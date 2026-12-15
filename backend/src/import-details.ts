import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { describeDetailsImport, importDetails, parseDetails } from './modules/oportunidades/index.ts';
import { closeConnection } from './shared/db.ts';

const usage = 'Uso: npm run import-details -- <arquivo.jsonl> --model <modelo> --version <versão da ficha>';

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { model: { type: 'string' }, version: { type: 'string' } },
  });
  const [file] = positionals;
  if (!file || !values.model || !values.version) throw new Error(usage);

  const lines = (await readFile(file, 'utf8')).split('\n').filter((line) => line.trim() !== '');
  const rows = lines.map((line) => parseDetails(JSON.parse(line)));
  console.log(describeDetailsImport(await importDetails(rows, { schemaVersion: values.version, model: values.model })));
} catch (error) {
  console.error('Importação de fichas falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
