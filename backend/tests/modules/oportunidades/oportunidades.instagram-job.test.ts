import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { sql } from 'drizzle-orm';
import { publishNewOportunidades } from '../../../src/modules/oportunidades/oportunidades.instagram-job.ts';
import { findPendingFichas, saveFicha } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';
import { instagramPosts } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { InstagramRejectedError, type InstagramClient } from '../../../src/shared/instagram-client.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const SITE = 'https://sia.exemplo';
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

type Seed = { id: number; publishedDaysAgo?: number; ficha?: Partial<Ficha> | null };

async function seed(t: TestContext, items: Seed[]) {
  await ingestWith(t, {
    pages: [
      items.map(({ id, publishedDaysAgo = 0 }) =>
        makeWordPressPost({
          id,
          date_gmt: `${day(-publishedDaysAgo)}T15:00:00`,
          link: `https://oportunidadesinternacionais.ufsc.br/?p=${id}`,
          title: { rendered: `Oportunidade ${id}` },
        }),
      ),
    ],
  });
  for (const pending of await findPendingFichas('v2', 50)) {
    const item = items.find(({ id }) => pending.title === `Oportunidade ${id}`)!;
    if (item.ficha === null) continue;
    const ficha = makeFicha({ publicationKind: 'abertura', kind: 'intercambio', deadline: day(20), ...item.ficha });
    const { rawHash, sourcesHash } = pending;
    await saveFicha(pending.id, ficha, { model: 'm', version: 'v2', rawHash, sourcesHash });
  }
}

function fakeInstagram({ onPrepare, onPublish }: { onPrepare?: () => void; onPublish?: () => void } = {}) {
  const images: string[] = [];
  let published = 0;
  const client: InstagramClient = {
    async prepare({ imageUrl }) {
      onPrepare?.();
      images.push(imageUrl);
      return `recipiente-${images.length}`;
    },
    async publish() {
      onPublish?.();
      return `midia-${++published}`;
    },
  };
  return { client, images, published: () => published };
}

const run = (instagram: InstagramClient, changes: { since?: string; dailyLimit?: number; initialPosts?: number } = {}) =>
  publishNewOportunidades({ instagram, ai: null, siteUrl: SITE, since: day(-3), dailyLimit: 2, initialPosts: 0, ...changes });

const imageOf = async (id: number) => `${SITE}/oportunidades/${await idOf(id)}/instagram.jpg`;
const silence = (t: TestContext) => t.mock.method(console, 'warn', () => {});

describe('publishNewOportunidades', () => {
  test('publica a oportunidade nova uma vez só', async (t) => {
    await seed(t, [{ id: 1 }]);
    const instagram = fakeInstagram();

    assert.deepEqual(await run(instagram.client), { published: 1, failed: 0, uncertain: 0 });
    assert.deepEqual(await run(instagram.client), { published: 0, failed: 0, uncertain: 0 });

    assert.deepEqual(instagram.images, [await imageOf(1)]);
    const [row] = await db.select().from(instagramPosts);
    assert.equal(row!.status, 'publicada');
    assert.equal(row!.mediaId, 'midia-1');
  });

  test('ignora as antigas, as encerradas e as sem ficha', async (t) => {
    await seed(t, [
      { id: 1, publishedDaysAgo: 30 },
      { id: 2, ficha: { deadline: day(-2) } },
      { id: 3, ficha: null },
    ]);
    const instagram = fakeInstagram();
    assert.equal((await run(instagram.client)).published, 0);
    assert.deepEqual(instagram.images, []);
  });

  test('respeita o limite do dia, começando pelo prazo mais próximo', async (t) => {
    await seed(t, [
      { id: 1, ficha: { deadline: null } },
      { id: 2, ficha: { deadline: day(30) } },
      { id: 3, ficha: { deadline: day(5) } },
    ]);
    const instagram = fakeInstagram();
    assert.equal((await run(instagram.client)).published, 2);
    assert.equal((await run(instagram.client)).published, 0);
    assert.deepEqual(instagram.images, [await imageOf(3), await imageOf(2)]);

    await db.execute(sql`update oportunidades_instagram set iniciada_em = iniciada_em - interval '1 day', publicada_em = publicada_em - interval '1 day'`);
    assert.equal((await run(instagram.client)).published, 1);
    assert.equal(instagram.images.at(-1), await imageOf(1));
  });

  test('começa o perfil pelos prazos mais próximos, mesmo antigos, e depois só publica as novas', async (t) => {
    await seed(t, [
      { id: 1, publishedDaysAgo: 60, ficha: { deadline: day(40) } },
      { id: 2, publishedDaysAgo: 60, ficha: { deadline: day(5) } },
      { id: 3, publishedDaysAgo: 60, ficha: { deadline: day(10) } },
      { id: 4, ficha: { deadline: day(50) } },
    ]);
    const instagram = fakeInstagram();
    const changes = { initialPosts: 2, dailyLimit: 5 };

    assert.equal((await run(instagram.client, changes)).published, 3);
    assert.equal((await run(instagram.client, changes)).published, 0);
    assert.deepEqual(instagram.images, [await imageOf(2), await imageOf(3), await imageOf(4)]);
  });

  test('se o Instagram recusa, tenta de novo na próxima execução', async (t) => {
    silence(t);
    await seed(t, [{ id: 1 }]);
    const reject = () => {
      throw new InstagramRejectedError('imagem inválida');
    };
    assert.deepEqual(await run(fakeInstagram({ onPrepare: reject }).client), { published: 0, failed: 1, uncertain: 0 });
    assert.deepEqual(await run(fakeInstagram({ onPublish: reject }).client), { published: 0, failed: 1, uncertain: 0 });
    assert.equal((await run(fakeInstagram().client)).published, 1);
  });

  test('se a conexão cai na hora de publicar, não arrisca publicar de novo', async (t) => {
    silence(t);
    await seed(t, [{ id: 1 }]);
    const drop = () => {
      throw new TypeError('fetch failed');
    };
    assert.deepEqual(await run(fakeInstagram({ onPublish: drop }).client), { published: 0, failed: 0, uncertain: 1 });
    assert.deepEqual(await run(fakeInstagram().client), { published: 0, failed: 0, uncertain: 0 });
    const [row] = await db.select().from(instagramPosts);
    assert.equal(row!.status, 'publicando');
  });
});
