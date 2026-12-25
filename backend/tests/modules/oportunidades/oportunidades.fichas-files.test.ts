import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { eq } from 'drizzle-orm';
import { buildExtractionMessages, extractFicha } from '../../../src/modules/oportunidades/oportunidades.extraction.ts';
import { exportFichas, importFichas } from '../../../src/modules/oportunidades/oportunidades.fichas-files.ts';
import { oportunidades, oportunidadesDetails, oportunidadesRaw } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import type { AiClient, AiMessage } from '../../../src/shared/ai-client.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const post = (id: number, title = `Oportunidade ${id}`, content = `<p>Texto ${id}</p>`) =>
  makeWordPressPost({ id, date_gmt: `2026-0${id}-01T01:00:00`, title: { rendered: title }, content: { rendered: content } });

const seed = (t: TestContext, posts = [post(1), post(2), post(3, 'Resultado final')]) => ingestWith(t, { pages: [posts] });

const folder = () => mkdtemp(join(tmpdir(), 'fichas-'));
const read = (directory: string, file: string) => readFile(join(directory, file), 'utf8');
const answer = (directory: string, file: string, content: unknown) =>
  writeFile(join(directory, file), JSON.stringify(content));
const exportAll = (directory: string, batch = 10) => exportFichas(directory, { limit: 100, batch });
const lots = async (directory: string) => (await readdir(directory)).filter((file) => file.startsWith('lote-')).toSorted();

describe('buildExtractionMessages', () => {
  test('monta as mesmas mensagens que extractFicha manda ao modelo', async () => {
    const input = { title: 'T', link: 'https://x.org', publishedAt: '2026-01-01', text: 'corpo', documents: [] };
    const calls: AiMessage[][] = [];
    const client: AiClient = {
      async complete(messages) {
        calls.push(messages);
        return { text: JSON.stringify(makeFicha()), usage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 } };
      },
    };

    await extractFicha(client, input);
    const built = buildExtractionMessages(input);

    assert.deepEqual(built.messages, calls[0]);
    assert.equal(built.sourceText, 'T\n\ncorpo');
    assert.equal(built.truncated, false);
    assert.equal(buildExtractionMessages({ ...input, text: 'x'.repeat(100_000) }).truncated, true);
  });
});

describe('exportFichas', () => {
  test('grava o prompt, os lotes no formato da extração e o manifesto', async (t) => {
    await seed(t);
    const directory = join(await folder(), 'nova');

    const summary = await exportAll(directory, 1);

    assert.deepEqual(await lots(directory), ['lote-001.md', 'lote-002.md']);
    const id = await idOf(2);
    const { messages } = buildExtractionMessages({
      title: 'Oportunidade 2',
      link: makeWordPressPost().link,
      publishedAt: '2026-01-31',
      text: 'Texto 2',
      documents: [],
    });
    assert.equal(await read(directory, 'regras.md'), messages[0]!.content);
    assert.equal(await read(directory, 'lote-001.md'), `### ID ${id}\n${messages[1]!.content}\n`);
    const manifest = JSON.parse(await read(directory, 'manifesto.json'));
    assert.equal(manifest.fichaVersion, 'v2');
    const [raw] = await db.select().from(oportunidadesRaw).where(eq(oportunidadesRaw.id, id));
    assert.deepEqual([manifest.publications[0].id, manifest.publications[0].rawHash], [id, raw!.hash]);
    assert.ok(manifest.publications[0].sourcesHash);
    assert.deepEqual([summary.publications, summary.batches, summary.truncated], [2, 2, 0]);
  });

  test('fecha o lote perto de 60 mil caracteres e deixa a publicação grande sozinha', async (t) => {
    const big = (id: number, size: number) => post(id, `Grande ${id}`, `<p>${'a'.repeat(size)}</p>`);
    await seed(t, [big(1, 25_000), big(2, 25_000), big(3, 70_000), big(4, 25_000)]);
    const directory = await folder();

    await exportAll(directory);

    const sizes = await Promise.all(
      (await lots(directory)).map(async (file) => (await read(directory, file)).match(/^### ID /gm)!.length),
    );
    assert.deepEqual(sizes, [1, 1, 2]);
  });

  test('recusa pasta que já tem arquivos', async (t) => {
    await seed(t);
    const directory = await folder();
    await writeFile(join(directory, 'algo.txt'), '');

    await assert.rejects(exportAll(directory), /não está vazia/);
  });
});

describe('importFichas', () => {
  test('ida e volta: grava as boas, e rodar de novo não duplica nada', async (t) => {
    await seed(t);
    const directory = await folder();
    await exportAll(directory);
    const [first, second] = [await idOf(1), await idOf(2)];
    await answer(directory, 'resposta-001.json', { [first]: makeFicha(), [second]: makeFicha({ summary: 'Outra' }) });

    const summary = await importFichas(directory, 'claude-haiku-5-5');

    assert.deepEqual(summary, { saved: 2, alreadySaved: 0, refused: [], unanswered: 0 });
    const rows = await db.select().from(oportunidadesDetails);
    assert.ok(rows.every((row) => row.model === 'claude-haiku-5-5' && row.schemaVersion === 'v2'));

    const again = await importFichas(directory, 'claude-haiku-5-5');

    assert.deepEqual(again, { saved: 0, alreadySaved: 2, refused: [], unanswered: 0 });
    assert.deepEqual(await db.select().from(oportunidadesDetails), rows);
  });

  test('com replace, a resposta nova substitui a ficha já gravada', async (t) => {
    await seed(t);
    const directory = await folder();
    await exportAll(directory);
    const id = await idOf(1);
    await answer(directory, 'resposta-001.json', { [id]: makeFicha({ summary: 'Antiga' }) });
    await importFichas(directory, 'm');
    await answer(directory, 'resposta-002.json', { [id]: makeFicha({ summary: 'Nova' }) });

    const summary = await importFichas(directory, 'm', { replace: true });

    assert.deepEqual([summary.saved, summary.alreadySaved], [1, 0]);
    const [row] = await db.select().from(oportunidadesDetails);
    assert.equal(row?.summary, 'Nova');
  });

  test('recusa ficha inválida e id de fora, e aceita a correção num arquivo posterior', async (t) => {
    await seed(t);
    const directory = await folder();
    await exportAll(directory);
    const [first, result] = [await idOf(1), await idOf(3)];
    await answer(directory, 'resposta-001.json', { [first]: makeFicha({ summary: '' }), [result]: makeFicha(), 999: makeFicha() });

    const summary = await importFichas(directory, 'm');

    assert.deepEqual([summary.saved, summary.unanswered], [0, 1]);
    assert.deepEqual(summary.refused.map((item) => item.id).toSorted(), [999, first, result].toSorted());
    const refused: typeof summary.refused = JSON.parse(await read(directory, 'recusadas.json'));
    assert.deepEqual(refused, summary.refused);
    assert.match(refused.find((item) => item.id === first)?.reasons.join() ?? '', /summary/);

    await answer(directory, 'resposta-002.json', { [first]: makeFicha() });
    const fixed = await importFichas(directory, 'm');

    assert.equal(fixed.saved, 1);
    assert.ok(!fixed.refused.some((item) => item.id === first));
  });

  test('recusa quando as fontes mudaram ou a publicação virou resultado', async (t) => {
    await seed(t);
    const directory = await folder();
    await exportAll(directory);
    const [first, second] = [await idOf(1), await idOf(2)];
    await db.update(oportunidadesRaw).set({ hash: 'outro' }).where(eq(oportunidadesRaw.id, first));
    await db.update(oportunidades).set({ title: 'Resultado final' }).where(eq(oportunidades.id, second));
    await answer(directory, 'resposta-001.json', { [first]: makeFicha(), [second]: makeFicha() });

    const summary = await importFichas(directory, 'm');

    assert.equal(summary.saved, 0);
    const reasons = Object.fromEntries(summary.refused.map((item) => [item.id, item.reasons.join()]));
    assert.match(reasons[first]!, /mudaram/);
    assert.match(reasons[second]!, /resultado/);
  });

  test('um arquivo que não é JSON é relatado sem parar a importação', async (t) => {
    await seed(t);
    const directory = await folder();
    await exportAll(directory);
    await writeFile(join(directory, 'resposta-001.json'), 'não é json');
    await answer(directory, 'resposta-002.json', { [await idOf(1)]: makeFicha() });

    const summary = await importFichas(directory, 'm');

    assert.equal(summary.saved, 1);
    assert.equal(summary.refused[0]!.file, 'resposta-001.json');
  });
});
