import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import type { OportunidadeDetails } from '../../../src/modules/oportunidades/oportunidades.details.ts';
import { oportunidadesDetails, oportunidadesRaw } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const haiku = { schemaVersion: 'v1', model: 'claude-haiku-5-5' };

function details(wpId: number, overrides: Partial<OportunidadeDetails> = {}): OportunidadeDetails {
  return { wpId, countries: ['IT'], deadline: '2027-04-30', scholarship: 'sim', audience: ['graduacao'], ...overrides };
}

async function findDetails(wpId: number) {
  const [row] = await db.select().from(oportunidadesDetails).where(eq(oportunidadesDetails.wpId, wpId));
  return row;
}

describe('importDetails', () => {
  test('grava a ficha com o hash atual do bruto, a versão e o modelo', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });
    const [raw] = await db.select().from(oportunidadesRaw);

    const summary = await importDetails([details(1)], haiku);

    assert.deepEqual(summary, { imported: 1 });
    const row = await findDetails(1);
    assert.deepEqual(
      { ...row, extractedAt: undefined },
      {
        wpId: 1,
        countries: ['IT'],
        deadline: '2027-04-30',
        scholarship: 'sim',
        audience: ['graduacao'],
        schemaVersion: 'v1',
        model: 'claude-haiku-5-5',
        rawHash: raw?.hash,
        extractedAt: undefined,
      },
    );
  });

  test('importar de novo substitui a ficha do post', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });
    await importDetails([details(1)], haiku);

    await importDetails([details(1, { deadline: null, audience: [] })], { schemaVersion: 'v2', model: 'claude-opus-5-5' });

    const row = await findDetails(1);
    assert.equal(row?.deadline, null);
    assert.deepEqual(row?.audience, []);
    assert.equal(row?.schemaVersion, 'v2');
    assert.equal(row?.model, 'claude-opus-5-5');
  });

  test('falha sem gravar nada se algum post não está no bruto', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });

    await assert.rejects(importDetails([details(1), details(99)], haiku), /post 99/);

    assert.equal(await findDetails(1), undefined);
  });

  test('o banco recusa país fora do código ISO', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 1 })]] });

    await assert.rejects(
      db.insert(oportunidadesDetails).values({ ...details(1, { countries: ['Itália'] }), ...haiku, rawHash: 'x' }),
      (error: Error) => /paises_em_codigo_iso/.test(String(error.cause)),
    );
  });
});
