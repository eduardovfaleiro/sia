import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { sql } from 'drizzle-orm';
import {
  publishDeadlineStories,
  publishStoriesNow,
} from '../../../src/modules/oportunidades/oportunidades.instagram-stories.ts';
import { findPendingFichas, saveFicha } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import { db } from '../../../src/shared/db.ts';
import { InstagramRejectedError, type InstagramClient } from '../../../src/shared/instagram-client.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const SITE = 'https://sia.exemplo';
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const inDays = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);

async function seed(t: TestContext, daysLeft: Record<number, number | null>) {
  const ids = Object.keys(daysLeft).map(Number);
  await ingestWith(t, {
    pages: [
      ids.map((id) =>
        makeWordPressPost({
          id,
          link: `https://oportunidadesinternacionais.ufsc.br/?p=${id}`,
          title: { rendered: `Oportunidade ${id}` },
        }),
      ),
    ],
  });
  for (const { id, title, rawHash, sourcesHash } of await findPendingFichas('v2', 50)) {
    const days = daysLeft[Number(title.split(' ')[1])]!;
    const ficha = makeFicha({ deadline: days === null ? null : inDays(days) });
    await saveFicha(id, ficha, { model: 'm', version: 'v2', rawHash, sourcesHash });
  }
}

function fakeInstagram({ onPublish }: { onPublish?: () => void } = {}) {
  const images: string[] = [];
  const client: InstagramClient = {
    async prepare(media) {
      assert.equal(media.kind, 'story');
      images.push(media.imageUrl);
      return `recipiente-${images.length}`;
    },
    async publish() {
      onPublish?.();
      return 'midia';
    },
  };
  return { client, images };
}

const run = (instagram: InstagramClient) => publishDeadlineStories({ instagram, siteUrl: SITE });
const storyOf = async (...wpIds: number[]) =>
  `${SITE}/instagram/story.jpg?ids=${(await Promise.all(wpIds.map((id) => idOf(id)))).join(',')}`;
const silence = (t: TestContext) => t.mock.method(console, 'warn', () => {});
const oneDayLater = () =>
  db.execute(sql`update oportunidades_fichas set prazo = prazo - 1`).then(() =>
    db.execute(sql`update oportunidades_instagram_avisos set prazo = prazo - 1`),
  );

describe('publishDeadlineStories', () => {
  test('avisa a 3 dias e na véspera, juntando as que fecham no mesmo dia', async (t) => {
    await seed(t, { 1: 3, 2: 3, 3: 1, 4: 0, 5: 10, 6: null, 7: -1 });
    const instagram = fakeInstagram();

    assert.deepEqual(await run(instagram.client), { published: 2, failed: 0, uncertain: 0 });

    assert.deepEqual(instagram.images, [await storyOf(3), await storyOf(1, 2)]);
  });

  test('não repete o aviso, mas manda o da véspera depois', async (t) => {
    await seed(t, { 1: 3 });
    const instagram = fakeInstagram();
    const published = async () => (await run(instagram.client)).published;

    assert.equal(await published(), 1);
    assert.equal(await published(), 0);
    await oneDayLater();
    assert.equal(await published(), 0);
    await oneDayLater();
    assert.equal(await published(), 1);
  });

  test('se a execução de 3 dias não rodou, avisa a 2 dias', async (t) => {
    await seed(t, { 1: 2 });
    assert.equal((await run(fakeInstagram().client)).published, 1);
  });

  test('recusado, tenta de novo; sem saber se saiu, não arrisca repetir', async (t) => {
    silence(t);
    await seed(t, { 1: 3 });
    const failing = (error: Error) =>
      fakeInstagram({
        onPublish: () => {
          throw error;
        },
      }).client;

    assert.deepEqual(await run(failing(new InstagramRejectedError('não'))), { published: 0, failed: 1, uncertain: 0 });
    assert.deepEqual(await run(failing(new TypeError('caiu'))), { published: 0, failed: 0, uncertain: 1 });
    assert.deepEqual(await run(fakeInstagram().client), { published: 0, failed: 0, uncertain: 0 });
  });
});

describe('publishStoriesNow', () => {
  test('publica um story para cada oportunidade pedida, na ordem', async () => {
    const instagram = fakeInstagram();
    const summary = await publishStoriesNow({ instagram: instagram.client, siteUrl: SITE }, [30, 10]);
    assert.equal(summary.published, 2);
    assert.deepEqual(instagram.images, [`${SITE}/instagram/story.jpg?ids=30`, `${SITE}/instagram/story.jpg?ids=10`]);
  });
});
