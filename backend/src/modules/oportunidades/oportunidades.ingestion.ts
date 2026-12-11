import { eq, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidadesIngestions } from './oportunidades.schema.ts';
import { fetchTagPosts } from './oportunidades.source.ts';

/**
 * Job de ingestão (o L do ETL, em construção). Por enquanto só registra a execução:
 * abre uma linha "em_andamento", busca os posts e fecha a linha como "sucesso" ou "falha".
 */
export async function runIngestion(): Promise<void> {
  // A linha é criada antes de tudo: mesmo que a coleta falhe, a execução fica registrada.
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
      // now() do Postgres, não new Date(): o relógio é o mesmo de iniciada_em, então finalizada_em nunca fica
      // "antes" do início (a restrição finalizada_apos_inicio recusaria).
      .set({ status: 'sucesso', finishedAt: sql`now()`, received: posts.length })
      .where(byId);
  } catch (error) {
    await db
      .update(oportunidadesIngestions)
      .set({ status: 'falha', finishedAt: sql`now()`, error: error instanceof Error ? error.message : String(error) })
      .where(byId);
    // Repassa o erro: quem chamou (o script) precisa saber que falhou.
    throw error;
  }
}
