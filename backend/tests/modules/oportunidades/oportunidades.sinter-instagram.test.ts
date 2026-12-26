import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { findPendingFichas, saveFicha } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import { dumpFichas, loadFichas } from '../../../src/modules/oportunidades/oportunidades.fichas-transfer.ts';
import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';
import { runReprocessing } from '../../../src/modules/oportunidades/oportunidades.reprocessing.ts';
import {
  oportunidades,
  oportunidadesAi,
  oportunidadesRaw,
  sinterInstagramPosts,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import {
  describeDecision,
  runSinterInstagram,
  type SinterInstagramRun,
} from '../../../src/modules/oportunidades/oportunidades.sinter-instagram.ts';
import type { KnownPublication, PostReading } from '../../../src/modules/oportunidades/oportunidades.sinter-instagram-reading.ts';
import { db } from '../../../src/shared/db.ts';
import type { InstagramMedia } from '../../../src/shared/instagram-reader.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
const usage = { inputTokens: 100, outputTokens: 10, cachedInputTokens: 0 };

const media = (id: string, changes: Partial<InstagramMedia> = {}): InstagramMedia => ({
  id,
  caption: `Legenda ${id}`,
  permalink: `https://www.instagram.com/p/${id}/`,
  publishedAt: daysAgo(1),
  imageUrls: [`https://cdn.exemplo/${id}.jpg`],
  ...changes,
});

const reading = (changes: Partial<PostReading> = {}): PostReading => ({
  relevant: true,
  title: 'Bolsa em Lyon',
  transcription: 'Inscrições abertas',
  duplicateOf: null,
  ...changes,
});

type Answer = Partial<PostReading> | Error | ((known: KnownPublication[]) => Partial<PostReading>);

type Fake = {
  posts?: InstagramMedia[];
  answers?: Record<string, Answer>;
  repeated?: (publication: KnownPublication, candidates: KnownPublication[]) => number | null;
  dryRun?: boolean;
};

async function run({ posts = [], answers = {}, repeated = () => null, dryRun = false }: Fake) {
  const read: { caption: string; images: string[]; known: KnownPublication[] }[] = [];
  const compared: { publication: KnownPublication; candidates: KnownPublication[] }[] = [];
  const params: SinterInstagramRun = {
    reader: { recentPosts: async () => posts },
    username: 'sinterufsc',
    ai: { complete: async () => ({ text: '', usage }) },
    downloadImage: async (url) => `data:${url}`,
    readPost: async (_client, { caption, images }, known) => {
      read.push({ caption, images, known: [...known] });
      const id = posts.find((post) => post.caption === caption)!.id;
      const answer = answers[id] ?? {};
      if (answer instanceof Error) throw answer;
      return { reading: reading(typeof answer === 'function' ? answer(known) : answer), usage };
    },
    findRepeated: async (_client, publication, candidates) => {
      compared.push({ publication, candidates });
      return { duplicateOf: repeated(publication, candidates), usage };
    },
    dryRun,
  };
  return { summary: await runSinterInstagram(params), read, compared };
}

const sitePost = (id: number, title = `Publicação do site ${id}`) =>
  makeWordPressPost({
    id,
    title: { rendered: title },
    date_gmt: daysAgo(2).toISOString().slice(0, 19),
    link: `https://oportunidadesinternacionais.ufsc.br/?p=${id}`,
  });

const seedSite = (t: TestContext, ...posts: ReturnType<typeof sitePost>[]) => ingestWith(t, { pages: [posts] });

const memory = () => db.select().from(sinterInstagramPosts).orderBy(sinterInstagramPosts.id);
const fromInstagram = () =>
  db
    .select({
      id: oportunidades.id,
      wpId: oportunidadesRaw.wpId,
      title: oportunidades.title,
      link: oportunidades.link,
      text: oportunidades.contentText,
      html: oportunidades.contentHtml,
      removedAt: oportunidades.removedAt,
    })
    .from(oportunidades)
    .innerJoin(oportunidadesRaw, eq(oportunidadesRaw.id, oportunidades.id))
    .where(eq(oportunidadesRaw.source, 'instagram'))
    .orderBy(oportunidades.id);

const silence = (t: TestContext) => t.mock.method(console, 'warn', () => {});

async function giveFicha(id: number, changes: Partial<Ficha> = {}) {
  const pending = (await findPendingFichas('v2', 50)).find((item) => item.id === id)!;
  const { rawHash, sourcesHash } = pending;
  const ficha = makeFicha({ publicationKind: 'abertura', kind: 'intercambio', ...changes });
  await saveFicha(id, ficha, { model: 'm', version: 'v2', rawHash, sourcesHash });
}

describe('runSinterInstagram', () => {
  test('adiciona o post novo como publicação com a ficha pendente', async (t) => {
    await seedSite(t, sitePost(1));
    const post = media('a', {
      caption: 'Bolsa <Lyon> & mais\n\nVeja a arte',
      publishedAt: new Date('2026-03-04T15:30:45.000Z'),
    });

    const { summary, read } = await run({ posts: [post], answers: { a: { transcription: 'Até 10/05' } } });

    assert.equal(summary.added, 1);
    assert.deepEqual(read[0]!.images, ['data:https://cdn.exemplo/a.jpg']);
    assert.deepEqual(read[0]!.known.map((item) => item.title), ['Publicação do site 1']);
    const [added] = await fromInstagram();
    const [row] = await memory();
    assert.equal(added!.wpId, row!.id);
    assert.equal(added!.title, 'Bolsa em Lyon');
    assert.equal(added!.link, post.permalink);
    assert.equal(added!.html, '<p>Bolsa &lt;Lyon&gt; &amp; mais</p><p>Veja a arte</p><p>Até 10/05</p>');
    assert.equal(added!.text, 'Bolsa <Lyon> & mais\n\nVeja a arte\n\nAté 10/05');
    assert.deepEqual([row!.status, row!.opportunityId, row!.mediaId], ['adicionada', added!.id, 'a']);
    assert.ok((await findPendingFichas('v2', 50)).some((item) => item.id === added!.id));
    assert.deepEqual(summary.usage, usage);
  });

  test('sem ingestão anterior do WordPress, falha antes de analisar', async () => {
    await assert.rejects(run({ posts: [media('a')] }), /ingestão/);
    assert.deepEqual(await memory(), []);
  });

  test('não repete o que acabou de adicionar', async (t) => {
    await seedSite(t, sitePost(1));
    const posts = [media('novo', { publishedAt: daysAgo(1) }), media('antigo', { publishedAt: daysAgo(3) })];

    const { summary, read } = await run({
      posts,
      answers: { novo: (known) => ({ duplicateOf: known.find((item) => item.title === 'Bolsa em Lyon')!.id }) },
    });

    assert.deepEqual(read.map((item) => item.caption), ['Legenda antigo', 'Legenda novo']);
    assert.deepEqual([summary.added, summary.repeated], [1, 1]);
    assert.equal((await fromInstagram()).length, 1);
  });

  test('não repete o que já está no banco e guarda de quem é repetido', async (t) => {
    await seedSite(t, sitePost(1));
    const siteId = await idOf(1);

    const { summary } = await run({ posts: [media('a')], answers: { a: { duplicateOf: siteId } } });

    assert.equal(summary.repeated, 1);
    assert.deepEqual(await fromInstagram(), []);
    const [row] = await memory();
    assert.deepEqual([row!.status, row!.opportunityId], ['repetida', siteId]);
  });

  test('não analisa o mesmo post duas vezes', async (t) => {
    await seedSite(t, sitePost(1));
    await run({ posts: [media('a')] });

    const { summary, read } = await run({ posts: [media('a')] });

    assert.equal(read.length, 0);
    assert.equal(summary.added, 0);
    assert.equal((await fromInstagram()).length, 1);
  });

  test('o irrelevante fica só na memória', async (t) => {
    await seedSite(t, sitePost(1));

    const { summary } = await run({ posts: [media('a')], answers: { a: { relevant: false } } });

    assert.equal(summary.irrelevant, 1);
    assert.deepEqual(await fromInstagram(), []);
    const [row] = await memory();
    assert.deepEqual([row!.status, row!.opportunityId], ['irrelevante', null]);
  });

  test('a falha não grava nada e o post é tentado depois', async (t) => {
    const warn = silence(t);
    await seedSite(t, sitePost(1));

    const failed = await run({ posts: [media('a')], answers: { a: new Error('IA fora do ar') } });
    assert.equal(failed.summary.failed, 1);
    assert.deepEqual(await memory(), []);
    assert.deepEqual(await fromInstagram(), []);
    assert.equal(warn.mock.callCount(), 1);

    assert.equal((await run({ posts: [media('a')] })).summary.added, 1);
  });

  test('não aceita como repetida uma publicação que não foi oferecida', async (t) => {
    silence(t);
    await seedSite(t, sitePost(1));
    const { summary } = await run({ posts: [media('a')], answers: { a: { duplicateOf: 999 } } });
    assert.equal(summary.failed, 1);
    assert.deepEqual(await memory(), []);
  });

  test('para depois de 3 falhas seguidas', async (t) => {
    silence(t);
    await seedSite(t, sitePost(1));
    const posts = ['a', 'b', 'c', 'd'].map((id, i) => media(id, { publishedAt: daysAgo(10 - i) }));
    const error = new Error('IA fora do ar');

    const { summary, read } = await run({ posts, answers: { a: error, b: error, c: error } });

    assert.equal(read.length, 3);
    assert.equal(summary.failed, 3);
    assert.deepEqual(await memory(), []);
  });

  test('a falha ao buscar a lista derruba o job', async () => {
    await assert.rejects(
      runSinterInstagram({
        reader: {
          recentPosts: async () => {
            throw new Error('Meta fora do ar');
          },
        },
        username: 'sinterufsc',
        ai: { complete: async () => ({ text: '', usage }) },
        downloadImage: async () => '',
        readPost: async () => ({ reading: reading(), usage }),
        findRepeated: async () => ({ duplicateOf: null, usage }),
        dryRun: false,
      }),
      /Meta fora do ar/,
    );
  });

  test('oferece só o que é recente ou tem prazo aberto, sem resultados', async (t) => {
    const old = (id: number, title?: string) => ({
      ...sitePost(id, title),
      date_gmt: daysAgo(500).toISOString().slice(0, 19),
    });
    await seedSite(t, sitePost(1), old(2), old(3), sitePost(4, 'Resultado final do edital'));
    await giveFicha(await idOf(3), { deadline: daysAgo(-10).toISOString().slice(0, 10), summary: 'Resumo da ficha' });

    const { read } = await run({ posts: [media('a')] });

    assert.deepEqual(read[0]!.known.map((item) => item.title).toSorted(), [
      'Publicação do site 1',
      'Publicação do site 3',
    ]);
    assert.equal(read[0]!.known.find((item) => item.title.endsWith('3'))!.summary, 'Resumo da ficha');
    assert.match(read[0]!.known.find((item) => item.title.endsWith('1'))!.summary!, /TU Ilmenau/);
  });

  test('a simulação devolve as decisões e não grava nada', async (t) => {
    await seedSite(t, sitePost(1));
    const posts = [
      media('a', { publishedAt: daysAgo(3) }),
      media('b', { publishedAt: daysAgo(2) }),
      media('c', { publishedAt: daysAgo(1) }),
    ];

    const { summary } = await run({
      posts,
      dryRun: true,
      answers: {
        b: (known) => ({ duplicateOf: known.find((item) => item.title === 'Bolsa em Lyon')!.id }),
        c: { relevant: false, title: 'Aviso' },
      },
    });

    assert.deepEqual(
      summary.decisions.map(({ title, status, duplicateOfTitle }) => [title, status, duplicateOfTitle]),
      [
        ['Bolsa em Lyon', 'adicionada', null],
        ['Bolsa em Lyon', 'repetida', 'Bolsa em Lyon'],
        ['Aviso', 'irrelevante', null],
      ],
    );
    assert.deepEqual(await memory(), []);
    assert.deepEqual(await fromInstagram(), []);
  });
});

describe('log da simulação', () => {
  test('mostra a data de cada post e o trecho só das adicionadas, numa linha', async (t) => {
    await seedSite(t, sitePost(1));
    const posts = [
      media('a', { caption: 'Bolsa em Lyon\n\nVeja a arte', publishedAt: new Date('2026-03-04T15:00:00.000Z') }),
      media('b', { publishedAt: new Date('2026-03-06T01:00:00.000Z') }),
    ];

    const { summary } = await run({
      posts,
      dryRun: true,
      answers: { a: { transcription: 'Até\n10/05' }, b: { relevant: false, title: 'Aviso' } },
    });

    assert.deepEqual(summary.decisions.map(describeDecision), [
      '- [adicionada] Bolsa em Lyon (https://www.instagram.com/p/a/), post de 2026-03-04 | legenda: Bolsa em Lyon Veja a arte | artes: Até 10/05',
      '- [irrelevante] Aviso (https://www.instagram.com/p/b/), post de 2026-03-05',
    ]);
  });

  test('corta a legenda e a transcrição longas', async (t) => {
    await seedSite(t, sitePost(1));

    const { summary } = await run({
      posts: [media('a', { caption: 'l'.repeat(1000) })],
      dryRun: true,
      answers: { a: { transcription: 't'.repeat(1000) } },
    });

    const line = describeDecision(summary.decisions[0]!);
    assert.ok(line.endsWith(` | legenda: ${'l'.repeat(300)}… | artes: ${'t'.repeat(300)}…`));
  });
});

describe('publicações do Instagram no resto do sistema', () => {
  async function addOne(t: TestContext) {
    await seedSite(t, sitePost(1));
    await run({ posts: [media('a')] });
    const [added] = await fromInstagram();
    return added!;
  }

  test('a ingestão do WordPress não as remove', async (t) => {
    await addOne(t);
    await seedSite(t, sitePost(1));
    assert.equal((await fromInstagram())[0]!.removedAt, null);
  });

  test('o reprocessamento as preserva e recria', async (t) => {
    const added = await addOne(t);

    assert.equal((await runReprocessing()).changed, 0);
    await db.delete(oportunidades).where(eq(oportunidades.id, added.id));
    assert.equal((await runReprocessing()).recreated, 1);

    assert.deepEqual(await fromInstagram(), [added]);
  });

  test('as fichas delas vão e voltam pelo arquivo', async (t) => {
    const added = await addOne(t);
    await giveFicha(added.id);
    const folder = await mkdtemp(join(tmpdir(), 'sia-fichas-'));
    t.after(() => rm(folder, { recursive: true }));

    await dumpFichas(join(folder, 'fichas.jsonl'));

    assert.equal((await loadFichas(join(folder, 'fichas.jsonl'))).alreadySaved, 1);
  });

  test('o ouro deixa de fora as que não são para a graduação', async (t) => {
    const added = await addOne(t);
    const inGold = async () => (await db.select().from(oportunidadesAi)).some((row) => row.id === added.id);

    await giveFicha(added.id, { audience: ['graduacao', 'pos_graduacao'] });
    assert.equal(await inGold(), true);

    await db.execute(sql`update oportunidades_fichas set publico = '{pos_graduacao}' where oportunidade_id = ${added.id}`);
    assert.equal(await inGold(), false);
  });
});

describe('quando o site publica o que já veio do Instagram', () => {
  async function addThenPublishOnSite(t: TestContext) {
    await seedSite(t, sitePost(1));
    await run({ posts: [media('a')] });
    await seedSite(t, sitePost(1), sitePost(2, 'Bolsa em Lyon no site'));
    return { added: (await fromInstagram())[0]!, siteId: await idOf(2) };
  }

  test('tira a do Instagram e aponta para a do site', async (t) => {
    const { added, siteId } = await addThenPublishOnSite(t);
    await db.update(oportunidades).set({ principalId: added.id }).where(eq(oportunidades.id, siteId));

    const { summary, compared } = await run({ repeated: () => siteId });

    assert.equal(summary.replaced, 1);
    assert.deepEqual(compared[0]!.candidates.map((item) => item.id), [siteId]);
    assert.equal(compared[0]!.publication.id, added.id);
    assert.notEqual((await fromInstagram())[0]!.removedAt, null);
    const [row] = await memory();
    assert.deepEqual([row!.status, row!.opportunityId], ['repetida', siteId]);
    const [site] = await db.select().from(oportunidades).where(eq(oportunidades.id, siteId));
    assert.equal(site!.principalId, null);
  });

  test('não compara o mesmo par duas vezes', async (t) => {
    await addThenPublishOnSite(t);

    assert.equal((await run({})).compared.length, 1);
    assert.equal((await run({})).compared.length, 0);

    await seedSite(t, sitePost(1), sitePost(2, 'Bolsa em Lyon no site'), sitePost(3));
    const { compared } = await run({});
    assert.deepEqual(compared[0]!.candidates.map((item) => item.id), [await idOf(3)]);
  });

  test('a simulação compara sem gravar', async (t) => {
    const { siteId } = await addThenPublishOnSite(t);

    const { summary } = await run({ repeated: () => siteId, dryRun: true });

    assert.equal(summary.replaced, 1);
    assert.equal((await fromInstagram())[0]!.removedAt, null);
    const [row] = await memory();
    assert.equal(row!.status, 'adicionada');
    assert.equal((await run({})).compared.length, 1);
  });
});
