import { db } from '../../shared/db.ts';
import { universidadesConvenios } from './universidades.schema.ts';
import { fetchConveniosPages } from './universidades.source.ts';
import { parseConveniosPage } from './universidades.transform.ts';

export type ConveniosSummary = { received: number; previous: number };

export function describeConveniosIngestion({ received, previous }: ConveniosSummary): string {
  return `Convênios atualizados: ${received} recebidos (antes havia ${previous}).`;
}

export async function runConveniosIngestion(): Promise<ConveniosSummary> {
  const pages = await fetchConveniosPages();
  const convenios = pages.flatMap(({ html, continent }) => parseConveniosPage(html, continent));

  return await db.transaction(async (tx) => {
    const previous = await tx.$count(universidadesConvenios);
    if (convenios.length * 2 < previous) {
      throw new Error(
        `Vieram ${convenios.length} convênios, menos da metade dos ${previous} já gravados; nada foi alterado`,
      );
    }

    await tx.delete(universidadesConvenios);
    await tx.insert(universidadesConvenios).values(convenios);
    return { received: convenios.length, previous };
  });
}
