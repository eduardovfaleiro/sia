import { join } from 'node:path';
import { after, before, beforeEach } from 'node:test';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { config } from '../../src/shared/config.ts';
import { checkConnection, closeConnection, db } from '../../src/shared/db.ts';

export function useTestDatabase() {
  before(async () => {
    if (!config.databaseUrl.endsWith('/sia_test')) {
      throw new Error(`Os testes só rodam no banco sia_test, não em ${config.databaseUrl}. Use npm test.`);
    }
    await checkConnection().catch((error: unknown) => {
      throw new Error('Banco de teste fora do ar: rode npm run db:up', { cause: error });
    });
    await migrate(db, { migrationsFolder: join(import.meta.dirname, '../../drizzle') });
  });

  beforeEach(async () => {
    await db.execute(sql`truncate oportunidades_ingestoes, oportunidades_reprocessamentos, oportunidades_bruto, oportunidades, oportunidades_fichas, oportunidades_documentos, oportunidades_documentos_vinculos, universidades_convenios, oportunidades_instagram_avisos restart identity cascade`);
  });

  after(closeConnection);
}
