import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Pool } from 'pg';
import { enableReadOnlyLogin } from '../../../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import { useTestDatabase } from '../../support/test-database.ts';

useTestDatabase();

const readOnlyUrl = process.env.READONLY_DATABASE_URL ?? '';

describe('enableReadOnlyLogin', () => {
  test('recusa liberar outro papel que não o sia_leitura', async () => {
    const adminUrl = new URL(readOnlyUrl);
    adminUrl.username = 'postgres';

    await assert.rejects(enableReadOnlyLogin(adminUrl.toString()), /só libera o papel sia_leitura/);
  });

  test('quando falha, a mensagem de erro não leva a senha (ela iria parar no log público do Actions)', async () => {
    const brokenUrl = new URL(readOnlyUrl);
    brokenUrl.password = 'senha-secreta%00quebrada';

    const error = await enableReadOnlyLogin(brokenUrl.toString()).then(
      () => assert.fail('deveria ter falhado'),
      (reason: unknown) => reason,
    );

    assert.doesNotMatch(String(error) + JSON.stringify(error, Object.getOwnPropertyNames(error)), /senha-secreta/);
  });

  test('aceita o usuário no formato do pooler do Supabase (papel.projeto) e libera o papel', async (t) => {
    const poolerUrl = new URL(readOnlyUrl);
    poolerUrl.username = `${poolerUrl.username}.projeto`;

    assert.equal(await enableReadOnlyLogin(poolerUrl.toString()), 'sia_leitura');

    const pool = new Pool({ connectionString: readOnlyUrl, max: 1 });
    t.after(() => pool.end());
    const { rows } = await pool.query<{ user: string }>('select current_user as user');
    assert.equal(rows[0]?.user, 'sia_leitura');
  });

  test('deixa o sia_leitura abrir até 10 conexões, para a API aguentar pedidos simultâneos', async (t) => {
    await enableReadOnlyLogin(readOnlyUrl);

    const pool = new Pool({ connectionString: readOnlyUrl, max: 1 });
    t.after(() => pool.end());
    const { rows } = await pool.query<{ limit: number }>(
      "select rolconnlimit as limit from pg_roles where rolname = 'sia_leitura'",
    );
    assert.equal(rows[0]?.limit, 10);
  });
});
