import { eq, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidadesIngestions } from './oportunidades.schema.ts';
import { fetchTagPosts } from './oportunidades.source.ts';

export async function runIngestion(): Promise<void> {
  const [ingestion] = await db
    .insert(oportunidadesIngestions)
    .values({})
    .returning({ id: oportunidadesIngestions.id });
  if (!ingestion) throw new Error('O banco não devolveu o id da ingestão criada');

  const byId = eq(oportunidadesIngestions.id, ingestion.id);

  try {
    const { posts } = await fetchTagPosts();

    await db
      .update(oportunidadesIngestions)
      .set({ status: 'sucesso', finishedAt: sql`now()`, received: posts.length })
      .where(byId);
  } catch (error) {
    await db
      .update(oportunidadesIngestions)
      .set({ status: 'falha', finishedAt: sql`now()`, error: error instanceof Error ? error.message : String(error) })
      .where(byId);
    throw error;
  }
}
