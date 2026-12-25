import { dumpFichas } from './modules/oportunidades/oportunidades.fichas-transfer.ts';
import { closeConnection } from './shared/db.ts';

try {
  const [file] = process.argv.slice(2);
  if (!file) throw new Error('Uso: npm run fichas:dump -- <arquivo.jsonl>');
  console.log(`${await dumpFichas(file)} fichas gravadas em ${file}.`);
} catch (error) {
  console.error('Exportação das fichas gravadas falhou:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
