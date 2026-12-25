import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';
import { findPendingFichas, saveFicha, savePrincipals } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import {
  oportunidades,
  oportunidadesDetails,
  oportunidadesDocuments,
  oportunidadesRaw,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost, pdfReply } from './oportunidades.fixtures.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const EDITAL = 'https://sinter.ufsc.br/files/edital.pdf';
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const source = { model: 'modelo-teste', version: 'v2', rawHash: 'bruto', sourcesHash: 'fontes' };

const seed = (t: Parameters<typeof ingestWith>[0]) =>
  ingestWith(t, {
    pages: [
      [
        makeWordPressPost({ id: 1, date_gmt: '2026-01-01T10:00:00', content: { rendered: `<a href="${EDITAL}">Edital 1</a>` } }),
        makeWordPressPost({ id: 2, date_gmt: '2026-02-01T10:00:00' }),
        makeWordPressPost({ id: 3, date_gmt: '2026-03-01T10:00:00', title: { rendered: 'Resultado final' } }),
      ],
    ],
    documents: { [EDITAL]: pdfReply('Texto do edital') },
  });

async function savePending(version: string) {
  for (const pending of await findPendingFichas(version, 10)) {
    await saveFicha(pending.id, makeFicha(), { model: 'm', version, rawHash: pending.rawHash, sourcesHash: pending.sourcesHash });
  }
}

describe('saveFicha', () => {
  test('grava todos os campos e substitui a ficha anterior', async (t) => {
    await seed(t);
    const id = await idOf(1);
    await importDetails([{ wpId: 1, countries: ['IT'], deadline: null, scholarship: 'sim', audience: [] }], {
      schemaVersion: 'v1',
      model: 'm',
    });
    const ficha: Ficha = makeFicha({
      program: 'elap',
      ufscSelection: true,
      opensAt: '2027-01-01',
      deadline: '2027-02-01',
      deadlineEvidence: 'até 01/02/2027',
      countries: ['CA'],
      languages: ['ingles'],
      online: true,
      benefits: ['passagem'],
      eligibility: 'Graduação',
      eligibleCourses: ['Direito'],
      steps: ['Enviar e-mail'],
      vacancies: 3,
      contact: 'a@ufsc.br',
      applyUrl: 'https://x.org/form',
    });

    await saveFicha(id, ficha, source);

    const [row] = await db.select().from(oportunidadesDetails);
    const { extractedAt, ...stored } = row!;
    assert.deepEqual(stored, {
      ...ficha,
      opportunityId: id,
      schemaVersion: 'v2',
      model: 'modelo-teste',
      rawHash: 'bruto',
      sourcesHash: 'fontes',
    });
    assert.ok(extractedAt);
  });

  test('uma ficha v2 precisa de tipo de publicação e resumo', async (t) => {
    await seed(t);
    await assert.rejects(
      db.insert(oportunidadesDetails).values({
        opportunityId: await idOf(1),
        scholarship: 'sim',
        schemaVersion: 'v2',
        model: 'm',
        rawHash: 'h',
      }),
      (error: Error) => String(error.cause).includes('ficha_v2_completa'),
    );
  });

  test('a importação das fichas v1 não sobrescreve uma v2', async (t) => {
    await seed(t);
    await saveFicha(await idOf(1), makeFicha({ countries: ['CA'] }), source);

    await importDetails([{ wpId: 1, countries: ['IT'], deadline: null, scholarship: 'sim', audience: [] }], {
      schemaVersion: 'v1',
      model: 'm',
    });

    const [row] = await db.select().from(oportunidadesDetails);
    assert.equal(row?.schemaVersion, 'v2');
    assert.deepEqual(row?.countries, ['CA']);
  });
});

describe('findPendingFichas', () => {
  test('devolve as vigentes sem ficha, mais recentes primeiro, sem as de resultado', async (t) => {
    await seed(t);

    const pending = await findPendingFichas('v2', 10);

    assert.deepEqual(pending.map((item) => item.id), [await idOf(2), await idOf(1)]);
    const [raw] = await db.select().from(oportunidadesRaw).where(eq(oportunidadesRaw.id, await idOf(1)));
    const [document] = await db.select().from(oportunidadesDocuments);
    assert.deepEqual(pending[1], {
      id: await idOf(1),
      title: makeWordPressPost().title.rendered,
      link: makeWordPressPost().link,
      publishedAt: new Date('2026-01-01T10:00:00Z'),
      text: '[Edital 1](https://sinter.ufsc.br/files/edital.pdf)',
      documents: [{ title: 'Edital 1', url: EDITAL, text: 'Texto do edital' }],
      rawHash: raw!.hash,
      sourcesHash: sha256(raw!.hash + document!.hash),
    });
    assert.equal((await findPendingFichas('v2', 1)).length, 1);
  });

  test('uma ficha v1 continua pendente, e a removida do site não entra', async (t) => {
    await seed(t);
    await importDetails([{ wpId: 1, countries: ['IT'], deadline: null, scholarship: 'sim', audience: [] }], {
      schemaVersion: 'v1',
      model: 'm',
    });
    await db.update(oportunidades).set({ removedAt: new Date() }).where(eq(oportunidades.id, await idOf(2)));

    assert.deepEqual((await findPendingFichas('v2', 10)).map((item) => item.id), [await idOf(1)]);
  });

  test('só volta a ficar pendente quando o hash das fontes muda', async (t) => {
    await seed(t);
    await savePending('v2');
    assert.deepEqual(await findPendingFichas('v2', 10), []);

    await db.update(oportunidadesDocuments).set({ hash: 'outro' });

    assert.deepEqual((await findPendingFichas('v2', 10)).map((item) => item.id), [await idOf(1)]);
  });
});

describe('savePrincipals', () => {
  test('liga e desliga publicações da principal', async (t) => {
    await seed(t);
    const [first, second] = [await idOf(1), await idOf(2)];
    const principals = () =>
      db.select({ principalId: oportunidades.principalId }).from(oportunidades).orderBy(oportunidades.id);

    await db.transaction((tx) => savePrincipals(tx, new Map([[second, first]])));
    assert.deepEqual((await principals()).map((row) => row.principalId), [null, first, null]);

    await db.transaction((tx) => savePrincipals(tx, new Map([[second, null]])));
    assert.deepEqual((await principals()).map((row) => row.principalId), [null, null, null]);
  });
});
