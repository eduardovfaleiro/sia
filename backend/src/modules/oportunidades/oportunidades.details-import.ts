import { inArray, sql } from 'drizzle-orm';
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
      .select({ wpId: oportunidadesRaw.wpId, hash: oportunidadesRaw.hash })
      .from(oportunidadesRaw)
      .where(inArray(oportunidadesRaw.wpId, rows.map((row) => row.wpId)));
    const hashes = new Map(raw.map((row) => [row.wpId, row.hash]));

    const values = rows.map((row) => {
      const rawHash = hashes.get(row.wpId);
      if (rawHash === undefined) throw new Error(`O post ${row.wpId} não está no bruto: rode npm run ingest antes`);
      return { ...row, ...source, rawHash };
    });

    await tx
      .insert(oportunidadesDetails)
      .values(values)
      .onConflictDoUpdate({
        target: oportunidadesDetails.wpId,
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
      });

    return { imported: values.length };
  });
}
