// Aplica as migrations pendentes da pasta drizzle/ e termina. Usado pelo serviço "migrate" do Docker.
// É o mesmo mecanismo dos testes; o drizzle-kit (npm run db:migrate) é dependência de desenvolvimento e não vai
// para a imagem. Os dois registram o que já foi aplicado na mesma tabela (drizzle.__drizzle_migrations).
import { join } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { closeConnection, db } from './shared/db.ts';

try {
  await migrate(db, { migrationsFolder: join(import.meta.dirname, '../drizzle') });
  console.log('Migrations aplicadas.');
} catch (error) {
  console.error('Falha ao aplicar as migrations:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
