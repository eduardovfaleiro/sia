import { eq, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { isResultPost } from './oportunidades.documents.ts';
import { upsertOportunidades } from './oportunidades.ingestion.ts';
import { oportunidades, oportunidadesRaw, oportunidadesReprocessings } from './oportunidades.schema.ts';
import type { WordPressPost } from './oportunidades.source.ts';
import { toCleanOportunidade, type CleanOportunidade } from './oportunidades.transform.ts';

export type ReprocessingSummary = { read: number; recreated: number; changed: number; unchanged: number };

export function describeReprocessing(s: ReprocessingSummary): string {
  return (
    `Reprocessamento concluído: ${s.read} lidas do bruto, ${s.recreated} recriadas, ` +
    `${s.changed} alteradas, ${s.unchanged} inalteradas.`
  );
}

export async function runReprocessing(): Promise<ReprocessingSummary> {
  const [run] = await db
    .insert(oportunidadesReprocessings)
    .values({})
    .returning({ id: oportunidadesReprocessings.id });
  if (!run) throw new Error('O banco não devolveu o id do reprocessamento criado');

  const byId = eq(oportunidadesReprocessings.id, run.id);

  try {
    return await db.transaction(async (tx) => {
      const stored = await tx
        .select({
          id: oportunidadesRaw.id,
          wpId: oportunidadesRaw.wpId,
          payload: oportunidadesRaw.payload,
          cleanId: oportunidades.id,
          title: oportunidades.title,
          link: oportunidades.link,
          publishedAt: oportunidades.publishedAt,
          modifiedAt: oportunidades.modifiedAt,
          contentHtml: oportunidades.contentHtml,
          contentText: oportunidades.contentText,
          isResult: oportunidades.isResult,
        })
        .from(oportunidadesRaw)
        .leftJoin(oportunidades, eq(oportunidades.id, oportunidadesRaw.id))
        .orderBy(oportunidadesRaw.id);

      const recreated: CleanOportunidade[] = [];
      const changed: CleanOportunidade[] = [];
      for (const row of stored) {
        const clean = { ...transform(row.wpId, row.payload), id: row.id };
        if (row.cleanId === null) recreated.push(clean);
        else if (!sameContent(clean, row)) changed.push(clean);
      }

      await upsertOportunidades(tx, [...recreated, ...changed], { restore: false });

      const summary: ReprocessingSummary = {
        read: stored.length,
        recreated: recreated.length,
        changed: changed.length,
        unchanged: stored.length - recreated.length - changed.length,
      };

      await tx
        .update(oportunidadesReprocessings)
        .set({ status: 'sucesso', finishedAt: sql`clock_timestamp()`, ...summary })
        .where(byId);

      return summary;
    });
  } catch (error) {
    await db
      .update(oportunidadesReprocessings)
      .set({ status: 'falha', finishedAt: sql`clock_timestamp()`, error: error instanceof Error ? error.message : String(error) })
      .where(byId);
    throw error;
  }
}

function transform(wpId: number, payload: unknown): CleanOportunidade {
  try {
    return toCleanOportunidade(payload as WordPressPost);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Não foi possível reprocessar o post ${wpId}: ${reason}`, { cause: error });
  }
}

type CurrentRow = {
  title: string | null;
  link: string | null;
  publishedAt: Date | null;
  modifiedAt: Date | null;
  contentHtml: string | null;
  contentText: string | null;
  isResult: boolean | null;
};

function sameContent(clean: CleanOportunidade, current: CurrentRow): boolean {
  return (
    clean.title === current.title &&
    clean.link === current.link &&
    clean.contentHtml === current.contentHtml &&
    clean.contentText === current.contentText &&
    isResultPost(clean.title) === current.isResult &&
    clean.publishedAt.getTime() === current.publishedAt?.getTime() &&
    clean.modifiedAt.getTime() === current.modifiedAt?.getTime()
  );
}
