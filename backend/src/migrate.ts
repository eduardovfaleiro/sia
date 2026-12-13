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
