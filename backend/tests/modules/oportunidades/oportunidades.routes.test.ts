import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { app } from '../../../src/app.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

let server: Server;
let baseUrl: string;

before(() => {
  server = app.listen(0);
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
});

after(() => server.close());

async function getOportunidades() {
  const res = await fetch(`${baseUrl}/oportunidades`);
  assert.equal(res.status, 200);
  return res.json();
}

describe('GET /oportunidades', () => {
  test('lista as oportunidades gravadas pela ingestão, das mais recentes para as mais antigas', async (t) => {
    await ingestWith(t, {
      pages: [
        [
          makeWordPressPost({ id: 10, date_gmt: '2026-10-01T12:00:00', title: { rendered: 'Edital &#8211; Portugal' } }),
          makeWordPressPost({ id: 11, date_gmt: '2026-11-23T14:27:11' }),
        ],
      ],
    });

    const body = await getOportunidades();

    assert.deepEqual(
      body.map((o: { id: number }) => o.id),
      [11, 10],
    );
    assert.deepEqual(body[1], {
      id: 10,
      title: 'Edital – Portugal',
      link: makeWordPressPost().link,
      publishedAt: '2026-10-01T12:00:00.000Z',
      contentHtml: makeWordPressPost().content.rendered,
    });
  });

  test('não mostra oportunidades removidas do site', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 10 }), makeWordPressPost({ id: 11 })]] });
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 10 })]] });

    const body = await getOportunidades();

    assert.deepEqual(
      body.map((o: { id: number }) => o.id),
      [10],
    );
  });

  test('responde lista vazia enquanto nenhuma ingestão rodou', async () => {
    assert.deepEqual(await getOportunidades(), []);
  });
});
