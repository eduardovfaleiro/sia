import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { findPendingFichas, saveFicha } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import { dumpFichas, loadFichas } from '../../../src/modules/oportunidades/oportunidades.fichas-transfer.ts';
import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';
import { oportunidadesDetails, oportunidadesRaw } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost, pdfReply } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const EDITAL = 'https://sinter.ufsc.br/files/edital.pdf';
const NONE = { saved: 0, stale: 0, alreadySaved: 0, changed: 0, missing: 0, refused: [] };

const post = (wpId: number, content = `<p>Texto ${wpId}</p>`) =>
  makeWordPressPost({ id: wpId, title: { rendered: `Oportunidade ${wpId}` }, content: { rendered: content } });
const withDocument = post(2, `<a href="${EDITAL}">Edital</a>`);

const seedOrigin = (t: TestContext) =>
  ingestWith(t, {
    pages: [[post(1), withDocument]],
    sinter: { posts: [[post(1), post(3)]] },
    documents: { [EDITAL]: pdfReply('Envie até 10 de abril de 2026') },
  });

async function seedDestination(t: TestContext, { pdf = pdfReply('Envie até 10 de abril de 2026'), first = post(1) } = {}) {
  await db.execute(sql`truncate oportunidades_ingestoes, oportunidades_bruto, oportunidades_documentos restart identity cascade`);
  const documents = { [EDITAL]: pdf };
  await ingestWith(t, { pages: [[withDocument]], sinter: { posts: [[post(3)]] }, documents });
  await ingestWith(t, { pages: [[withDocument, first]], sinter: { posts: [[post(3), post(1)]] }, documents });
}

async function saveAll(fichaFor: (title: string) => Ficha = () => makeFicha()) {
  for (const pending of await findPendingFichas('v2', 10)) {
    const { id, title, rawHash, sourcesHash } = pending;
    await saveFicha(id, fichaFor(title), { model: 'claude-haiku-5-5', version: 'v2', rawHash, sourcesHash });
  }
}

const newFile = async () => join(await mkdtemp(join(tmpdir(), 'fichas-')), 'fichas.jsonl');
const lines = async (file: string) =>
  (await readFile(file, 'utf8')).trimEnd().split('\n').map((line) => JSON.parse(line));

async function storedByPost() {
  const rows = await db
    .select()
    .from(oportunidadesDetails)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidadesDetails.opportunityId))
    .orderBy(oportunidadesRaw.source, oportunidadesRaw.wpId);
  return rows.map((row) => ({
    key: `${row.oportunidades_bruto.source}:${row.oportunidades_bruto.wpId}`,
    summary: row.oportunidades_fichas.summary,
  }));
}

describe('dumpFichas', () => {
  test('uma linha por ficha, por origem e wpId, igual a cada execução', async (t) => {
    await seedOrigin(t);
    await saveAll();
    const [first, second] = [await newFile(), await newFile()];

    assert.equal(await dumpFichas(first), 4);
    await dumpFichas(second);

    assert.equal(await readFile(first, 'utf8'), await readFile(second, 'utf8'));
    const rows = await lines(first);
    assert.deepEqual(rows.map((row) => `${row.source}:${row.wpId}`), [
      'oportunidades:1',
      'oportunidades:2',
      'sinter:1',
      'sinter:3',
    ]);
    assert.deepEqual(Object.keys(rows[0]), ['source', 'wpId', 'rawHash', 'sourcesHash', 'model', 'version', 'ficha']);
    assert.deepEqual(rows[0].ficha, makeFicha());
  });
});

describe('loadFichas', () => {
  test('ida e volta entre ids internos diferentes, sem sobrescrever na segunda vez', async (t) => {
    await seedOrigin(t);
    await saveAll((title) => makeFicha({ summary: title }));
    await db.update(oportunidadesDetails).set({ summary: sql`${oportunidadesDetails.opportunityId}::text` });
    const file = await newFile();
    await dumpFichas(file);
    const before = await storedByPost();
    const originId = await idOf(1);

    await seedDestination(t);
    assert.notEqual(await idOf(1), originId);

    assert.deepEqual(await loadFichas(file), { ...NONE, saved: 4 });
    assert.deepEqual(await storedByPost(), before);
    assert.deepEqual(await findPendingFichas('v2', 10), []);

    const rows = await db.select().from(oportunidadesDetails);
    assert.deepEqual(await loadFichas(file), { ...NONE, alreadySaved: 4 });
    assert.deepEqual(await db.select().from(oportunidadesDetails), rows);
  });

  test('PDF ilegível no destino grava com as fontes do arquivo e fica pendente', async (t) => {
    await seedOrigin(t);
    await saveAll();
    const file = await newFile();
    await dumpFichas(file);

    await seedDestination(t, { pdf: () => new Response('', { status: 404 }) });

    assert.deepEqual(await loadFichas(file), { ...NONE, saved: 3, stale: 1 });
    assert.deepEqual((await findPendingFichas('v2', 10)).map((item) => item.id), [await idOf(2)]);
    assert.deepEqual(await loadFichas(file), { ...NONE, alreadySaved: 4 });
  });

  test('recusa a ficha cuja prova só estava no PDF que o destino não lê', async (t) => {
    await seedOrigin(t);
    await saveAll((title) =>
      title === 'Oportunidade 2'
        ? makeFicha({ deadline: '2026-04-10', deadlineEvidence: 'até 10 de abril de 2026' })
        : makeFicha(),
    );
    const file = await newFile();
    await dumpFichas(file);

    await seedDestination(t, { pdf: () => new Response('', { status: 404 }) });
    const summary = await loadFichas(file);

    assert.equal(summary.saved, 3);
    assert.deepEqual(summary.refused.map((item) => [item.source, item.wpId]), [['oportunidades', 2]]);
    assert.match(summary.refused[0]!.reasons.join(), /deadlineEvidence/);
  });

  test('pula publicação que mudou ou não existe no destino', async (t) => {
    await seedOrigin(t);
    await saveAll();
    const file = await newFile();
    await dumpFichas(file);
    const [row] = await lines(file);
    await writeFile(file, `${await readFile(file, 'utf8')}${JSON.stringify({ ...row, wpId: 999 })}\n`);

    await seedDestination(t, { first: post(1, '<p>Outro texto</p>') });

    assert.deepEqual(await loadFichas(file), { ...NONE, saved: 3, changed: 1, missing: 1 });
  });
});
