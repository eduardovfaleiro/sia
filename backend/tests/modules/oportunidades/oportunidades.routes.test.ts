import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test } from 'node:test';
import type { Server } from 'node:http';
import { app } from '../../../src/app.ts';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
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

async function getPage(query = '') {
  const res = await fetch(`${baseUrl}/oportunidades${query}`);
  assert.equal(res.status, 200);
  return res.json();
}

const INTERNAL_ID_OFFSET = 9_991;

function ids(page: { items: { id: number }[] }) {
  return page.items.map((o) => o.id - INTERNAL_ID_OFFSET);
}

function postsPublishedOn(...days: string[]) {
  return days.map((day, index) => makeWordPressPost({ id: 10 + index, date_gmt: `${day}T12:00:00` }));
}

describe('GET /oportunidades', () => {
  test('lista as oportunidades das mais recentes para as mais antigas, com a ficha de cada uma', async (t) => {
    await ingestWith(t, {
      pages: [
        [
          makeWordPressPost({ id: 10, date_gmt: '2026-10-01T12:00:00', title: { rendered: 'Edital &#8211; Portugal' } }),
          makeWordPressPost({ id: 11, date_gmt: '2026-11-23T14:27:11' }),
        ],
      ],
    });
    await importDetails(
      [{ wpId: 10, countries: ['PT'], deadline: '2999-01-31', scholarship: 'sim', audience: ['graduacao'] }],
      { schemaVersion: 'v1', model: 'claude-haiku-5-5' },
    );

    const body = await getPage();

    assert.deepEqual(ids(body), [11, 10]);
    assert.deepEqual(body.items[1], {
      id: 10001,
      title: 'Edital – Portugal',
      link: makeWordPressPost().link,
      publishedAt: '2026-10-01',
      deadline: '2999-01-31',
      status: 'aberta',
      countries: ['PT'],
      scholarship: 'sim',
      audience: ['graduacao'],
    });
    assert.deepEqual(
      { ...body.items[0], title: undefined, link: undefined, publishedAt: undefined },
      {
        id: 10002,
        title: undefined,
        link: undefined,
        publishedAt: undefined,
        deadline: null,
        status: 'sem_ficha',
        countries: [],
        scholarship: null,
        audience: [],
      },
    );
  });

  test('divide em páginas e informa o total', async (t) => {
    await ingestWith(t, { pages: [postsPublishedOn('2026-01-01', '2026-02-01', '2026-03-01')] });

    const first = await getPage('?page=1&pageSize=2');
    const second = await getPage('?page=2&pageSize=2');

    assert.deepEqual(ids(first), [12, 11]);
    assert.deepEqual(
      { ...second, items: ids(second) },
      { items: [10], page: 2, pageSize: 2, total: 3, totalPages: 2 },
    );
  });

  test('usa a página 1 com 20 itens quando a página não é informada', async (t) => {
    await ingestWith(t, { pages: [postsPublishedOn('2026-01-01')] });

    const body = await getPage();

    assert.deepEqual({ ...body, items: ids(body) }, { items: [10], page: 1, pageSize: 20, total: 1, totalPages: 1 });
  });

  test('responde página vazia, com o total real, quando a página passa do fim', async (t) => {
    await ingestWith(t, { pages: [postsPublishedOn('2026-01-01')] });

    const body = await getPage('?page=5');

    assert.deepEqual(body, { items: [], page: 5, pageSize: 20, total: 1, totalPages: 1 });
  });

  test('não mostra oportunidades removidas do site', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 10 }), makeWordPressPost({ id: 11 })]] });
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 10 })]] });

    const body = await getPage();

    assert.deepEqual(ids(body), [10]);
    assert.equal(body.total, 1);
  });

  test('deixa a CDN guardar a lista por 1 hora e servir a cópia antiga enquanto atualiza', async () => {
    const res = await fetch(`${baseUrl}/oportunidades`);

    assert.equal(res.headers.get('cache-control'), 'public, s-maxage=3600, stale-while-revalidate=86400');
  });

  test('não deixa a CDN guardar respostas de erro', async () => {
    const res = await fetch(`${baseUrl}/oportunidades?page=0`);

    assert.equal(res.status, 400);
    assert.doesNotMatch(res.headers.get('cache-control') ?? '', /s-maxage/);
  });

  test('responde página vazia enquanto nenhuma ingestão rodou', async () => {
    assert.deepEqual(await getPage(), { items: [], page: 1, pageSize: 20, total: 0, totalPages: 0 });
  });

  for (const query of ['?page=0', '?page=abc', '?page=1.5', '?pageSize=0', '?pageSize=51', '?pageSize=-3']) {
    test(`recusa parâmetros de página inválidos (${query})`, async () => {
      const res = await fetch(`${baseUrl}/oportunidades${query}`);

      assert.equal(res.status, 400);
      assert.match((await res.json()).error, /page/);
    });
  }
});

async function seedWithDetails(t: Parameters<typeof ingestWith>[0]) {
  await ingestWith(t, { pages: [postsPublishedOn('2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01', '2026-05-01', '2026-06-01')] });
  await importDetails(
    [
      { wpId: 10, countries: ['FR'], deadline: '2999-01-31', scholarship: 'sim', audience: ['graduacao'] },
      { wpId: 11, countries: ['FR', 'DE'], deadline: '2000-01-31', scholarship: 'sim', audience: ['graduacao'] },
      { wpId: 12, countries: ['DE'], deadline: null, scholarship: 'nao', audience: ['graduacao'] },
      { wpId: 13, countries: ['DE'], deadline: '2000-01-31', scholarship: 'nao_informado', audience: ['graduacao'] },
      { wpId: 14, countries: [], deadline: '2999-01-31', scholarship: 'nao', audience: ['graduacao'] },
    ],
    { schemaVersion: 'v1', model: 'claude-haiku-5-5' },
  );
}

describe('GET /oportunidades com filtros', () => {
  test('em_aberto mostra as abertas, as sem prazo e as ainda sem ficha, e esconde as encerradas', async (t) => {
    await seedWithDetails(t);

    const body = await getPage('?situacao=em_aberto');

    assert.deepEqual(ids(body), [14, 10, 15, 12]);
    assert.equal(body.total, 4);
  });

  test('encerradas mostra só as encerradas', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(ids(await getPage('?situacao=encerradas')), [13, 11]);
  });

  test('todas é o padrão', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(ids(await getPage('?situacao=todas')), ids(await getPage()));
  });

  test('pais mostra as oportunidades que incluem o país, mesmo com outros países juntos', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(ids(await getPage('?pais=FR')), [11, 10]);
  });

  test('bolsa=sim mostra só as que têm bolsa', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(ids(await getPage('?bolsa=sim')), [11, 10]);
  });

  test('combina os filtros, e o total e as páginas contam só o que passou', async (t) => {
    await seedWithDetails(t);

    const body = await getPage('?situacao=em_aberto&pais=DE&pageSize=1');

    assert.deepEqual({ ...body, items: ids(body) }, { items: [12], page: 1, pageSize: 1, total: 1, totalPages: 1 });
  });

  for (const query of ['?situacao=aberta', '?pais=fr', '?pais=FRA', '?bolsa=nao', '?pais=FR&pais=DE']) {
    test(`recusa filtros inválidos (${query})`, async () => {
      const res = await fetch(`${baseUrl}/oportunidades${query}`);

      assert.equal(res.status, 400);
      assert.match((await res.json()).error, /situacao|pais|bolsa/);
    });
  }
});

describe('ordem da lista', () => {
  test('todas ficam só por data, das mais recentes para as mais antigas', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(ids(await getPage('?situacao=todas')), [15, 14, 13, 12, 11, 10]);
  });

  test('em_aberto põe as abertas primeiro, depois as sem prazo e as sem ficha; mais recentes primeiro em cada grupo', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(ids(await getPage('?situacao=em_aberto')), [14, 10, 15, 12]);
  });
});

describe('GET /oportunidades/filtros', () => {
  async function getOptions(query = '') {
    const res = await fetch(`${baseUrl}/oportunidades/filtros${query}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.json();
  }

  test('conta cada situação e cada país, com os países mais frequentes primeiro', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(await getOptions(), {
      statuses: { em_aberto: 4, encerradas: 2, todas: 6 },
      countries: [
        { code: 'DE', total: 3 },
        { code: 'FR', total: 2 },
      ],
    });
  });

  test('a contagem das situações respeita o país e a bolsa, e a dos países respeita a situação e a bolsa', async (t) => {
    await seedWithDetails(t);

    assert.deepEqual(await getOptions('?situacao=em_aberto&pais=FR&bolsa=sim'), {
      statuses: { em_aberto: 1, encerradas: 1, todas: 2 },
      countries: [{ code: 'FR', total: 1 }],
    });
  });

  test('recusa filtros inválidos', async () => {
    const res = await fetch(`${baseUrl}/oportunidades/filtros?pais=Brasil`);

    assert.equal(res.status, 400);
  });
});
