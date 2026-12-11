import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, before, beforeEach, describe, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { runIngestion } from '../../../src/modules/oportunidades/oportunidades.ingestion.ts';
import { oportunidadesIngestions } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { config } from '../../../src/shared/config.ts';
import { checkConnection, closeConnection, db } from '../../../src/shared/db.ts';
import { makeWordPressPost, mockWordPress } from './oportunidades.fixtures.ts';

// Teste de integração: Postgres de verdade (container postgres-test, porta 5435), WordPress simulado.

before(async () => {
  // Trava de segurança: os testes apagam tabelas, então nunca podem rodar contra o banco de desenvolvimento.
  if (!config.databaseUrl.endsWith('/sia_test')) {
    throw new Error(`Os testes só rodam no banco sia_test, não em ${config.databaseUrl}. Use npm test.`);
  }
  await checkConnection().catch((error: unknown) => {
    throw new Error('Banco de teste fora do ar: rode npm run db:up', { cause: error });
  });
  await migrate(db, { migrationsFolder: join(import.meta.dirname, '../../../drizzle') });
});

beforeEach(async () => {
  await db.execute(sql`truncate oportunidades_ingestoes, oportunidades_bruto, oportunidades restart identity cascade`);
});

after(closeConnection);

describe('runIngestion', () => {
  test('registra uma execução bem-sucedida com o total de posts recebidos', async (t) => {
    mockWordPress(t, { pages: [[makeWordPressPost({ id: 1 }), makeWordPressPost({ id: 2 })], [makeWordPressPost({ id: 3 })]] });

    await runIngestion();

    const ingestions = await db.select().from(oportunidadesIngestions);
    assert.equal(ingestions.length, 1);
    const [ingestion] = ingestions;
    assert.equal(ingestion?.status, 'sucesso');
    assert.equal(ingestion?.received, 3);
    assert.ok(ingestion?.finishedAt, 'finalizada_em deveria estar preenchida');
    assert.equal(ingestion?.error, null);
  });

  test('registra a falha com a mensagem de erro e repassa o erro', async (t) => {
    mockWordPress(t, { pages: [[makeWordPressPost()]], postsStatus: 500 });

    await assert.rejects(runIngestion(), /HTTP 500/);

    const [ingestion] = await db.select().from(oportunidadesIngestions);
    assert.equal(ingestion?.status, 'falha');
    assert.match(ingestion?.error ?? '', /HTTP 500/);
    assert.ok(ingestion?.finishedAt, 'finalizada_em deveria estar preenchida');
  });
});
