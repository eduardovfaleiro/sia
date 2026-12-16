import { join } from 'node:path';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { enableReadOnlyLogin } from './modules/oportunidades/index.ts';
import { closeConnection, db } from './shared/db.ts';

try {
  await migrate(db, { migrationsFolder: join(import.meta.dirname, '../drizzle') });
  console.log('Migrations aplicadas.');
  const readOnlyUrl = process.env.READONLY_DATABASE_URL;
  if (readOnlyUrl) {
    await enableReadOnlyLogin(readOnlyUrl);
    console.log('Login do papel só de leitura atualizado.');
  }
} catch (error) {
  console.error('Falha ao aplicar as migrations:', error);
  process.exitCode = 1;
} finally {
  await closeConnection();
}
