import type { TestContext } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { runIngestion } from '../../../src/modules/oportunidades/oportunidades.ingestion.ts';
import { oportunidadesRaw } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import type { PublicationSource } from '../../../src/modules/oportunidades/oportunidades.source.ts';
import { db } from '../../../src/shared/db.ts';
import { mockWordPress } from './oportunidades.fixtures.ts';

export async function ingestWith(t: TestContext, wordPress: Parameters<typeof mockWordPress>[1]) {
  const fetchMock = mockWordPress(t, wordPress);
  try {
    await runIngestion();
  } finally {
    fetchMock.mock.restore();
  }
}

export async function idOf(wpId: number, source: PublicationSource = 'oportunidades'): Promise<number> {
  const [row] = await db
    .select({ id: oportunidadesRaw.id })
    .from(oportunidadesRaw)
    .where(and(eq(oportunidadesRaw.source, source), eq(oportunidadesRaw.wpId, wpId)));
  if (!row) throw new Error(`O post ${wpId} de ${source} não está no bruto`);
  return row.id;
}
