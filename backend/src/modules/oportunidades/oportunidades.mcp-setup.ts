import { sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';

const READ_ONLY_ROLE = 'sia_leitura';
const CONNECTION_LIMIT = 10;

function errorCode(error: unknown): string {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause;
  return typeof cause?.code === 'string' ? cause.code : 'desconhecido';
}

export async function enableReadOnlyLogin(readOnlyUrl: string): Promise<string> {
  const url = new URL(readOnlyUrl);
  const [user = ''] = decodeURIComponent(url.username).split('.');
  const password = decodeURIComponent(url.password);
  if (!user || !password) throw new Error('READONLY_DATABASE_URL precisa ter usuário e senha');
  if (user !== READ_ONLY_ROLE) {
    throw new Error(`enableReadOnlyLogin só libera o papel ${READ_ONLY_ROLE}; a READONLY_DATABASE_URL usa outro usuário`);
  }

  try {
    const result = await db.execute<{ command: string }>(
      sql`select format('alter role %I login password %L connection limit %s', ${user}::text, ${password}::text, ${CONNECTION_LIMIT}::int) as command`,
    );
    const command = result.rows[0]?.command;
    if (!command) throw new Error('O banco não montou o comando para liberar o login');
    await db.execute(sql.raw(command));
  } catch (error) {
    throw new Error(
      `Não foi possível liberar o login do ${READ_ONLY_ROLE} (código ${errorCode(error)}; a mensagem original foi omitida porque contém a senha)`,
    );
  }
  return user;
}
