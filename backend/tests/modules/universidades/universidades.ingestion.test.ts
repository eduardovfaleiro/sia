import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { runConveniosIngestion } from '../../../src/modules/universidades/universidades.ingestion.ts';
import { universidadesConvenios } from '../../../src/modules/universidades/universidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makePage, makeTable } from './universidades.fixtures.ts';

useTestDatabase();

async function ingest(t: TestContext, institutionsPerContinent: string[]) {
  const html = makePage({ 'França': institutionsPerContinent.map((name) => makeTable({ 'Instituicão': name })) });
  const fetchMock = t.mock.method(globalThis, 'fetch', async (input: string) =>
    new Response(input.includes('/europa/') ? html : makePage({ 'Chile': [makeTable()] })),
  );
  try {
    return await runConveniosIngestion();
  } finally {
    fetchMock.mock.restore();
  }
}

const institutions = async () =>
  (await db.select().from(universidadesConvenios).orderBy(universidadesConvenios.institution)).map((row) => row.institution);

describe('runConveniosIngestion', () => {
  test('grava os convênios de todos os continentes e substitui tudo na vez seguinte', async (t) => {
    const first = await ingest(t, ['A', 'B']);
    assert.equal(first.received, 8);

    await ingest(t, ['C']);

    assert.equal((await institutions()).length, 7);
    assert.ok((await institutions()).includes('C'));
    assert.ok(!(await institutions()).includes('A'));
  });

  test('recusa uma coleta com menos da metade do que já existe e não altera nada', async (t) => {
    await ingest(t, Array.from({ length: 20 }, (_, i) => `U${i}`));
    const before = await db.select().from(universidadesConvenios);

    await assert.rejects(ingest(t, ['A']), /menos da metade/);

    assert.deepEqual(await db.select().from(universidadesConvenios), before);
  });
});
