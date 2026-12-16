import { sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';

const CONNECTION_LIMIT = 10;

export async function enableReadOnlyLogin(readOnlyUrl: string): Promise<string> {
  const url = new URL(readOnlyUrl);
  const [user = ''] = decodeURIComponent(url.username).split('.');
  const password = decodeURIComponent(url.password);
  if (!user || !password) throw new Error('READONLY_DATABASE_URL precisa ter usuário e senha');

  const result = await db.execute<{ command: string }>(
    sql`select format('alter role %I login password %L connection limit %s', ${user}::text, ${password}::text, ${CONNECTION_LIMIT}::int) as command`,
  );
  const command = result.rows[0]?.command;
  if (!command) throw new Error('O banco não montou o comando para liberar o login');
  await db.execute(sql.raw(command));
  return user;
}
