import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import type { OportunidadeDetails } from './oportunidades.details.ts';
import { oportunidadesDetails, oportunidadesRaw } from './oportunidades.schema.ts';

export type DetailsSource = { schemaVersion: string; model: string };
export type DetailsImportSummary = { imported: number };

export function describeDetailsImport(s: DetailsImportSummary): string {
  return `Importação de fichas concluída: ${s.imported} gravadas.`;
}

export async function importDetails(rows: OportunidadeDetails[], source: DetailsSource): Promise<DetailsImportSummary> {
  if (rows.length === 0) return { imported: 0 };

  return await db.transaction(async (tx) => {
    const raw = await tx
      .select({ id: oportunidadesRaw.id, wpId: oportunidadesRaw.wpId, hash: oportunidadesRaw.hash })
      .from(oportunidadesRaw)
      .where(
        and(
          eq(oportunidadesRaw.source, 'oportunidades'),
          inArray(oportunidadesRaw.wpId, rows.map((row) => row.wpId)),
        ),
      );
    const posts = new Map(raw.map((row) => [row.wpId, row]));

    const values = rows.map(({ wpId, ...details }) => {
      const post = posts.get(wpId);
      if (!post) throw new Error(`O post ${wpId} não está no bruto: rode npm run ingest antes`);
      return { ...details, ...source, opportunityId: post.id, rawHash: post.hash };
    });

    await tx
      .insert(oportunidadesDetails)
      .values(values)
      .onConflictDoUpdate({
        target: oportunidadesDetails.opportunityId,
        set: {
          countries: sql`excluded.paises`,
          deadline: sql`excluded.prazo`,
          scholarship: sql`excluded.bolsa`,
          audience: sql`excluded.publico`,
          schemaVersion: sql`excluded.versao_ficha`,
          model: sql`excluded.modelo`,
          rawHash: sql`excluded.hash_bruto`,
          extractedAt: sql`now()`,
        },
        setWhere: sql`${oportunidadesDetails.schemaVersion} <> 'v2'`,
      });

    return { imported: values.length };
  });
}
