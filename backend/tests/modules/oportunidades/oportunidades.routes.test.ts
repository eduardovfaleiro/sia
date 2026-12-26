import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, test, type TestContext } from 'node:test';
import type { Server } from 'node:http';
import { sql } from 'drizzle-orm';
import { app } from '../../../src/app.ts';
import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';
import { saveFicha, savePrincipals } from '../../../src/modules/oportunidades/oportunidades.fichas-store.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeFicha } from './oportunidades.ficha-fixtures.ts';
import { makeWordPressPost, pdfReply } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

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

const CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';

const INTERNAL_ID_OFFSET = 9_991;

function ids(page: { items: { id: number }[] }) {
  return page.items.map((o) => o.id - INTERNAL_ID_OFFSET);
}

function postsPublishedOn(...days: string[]) {
  return days.map((day, index) => makeWordPressPost({ id: 10 + index, date_gmt: `${day}T12:00:00` }));
}

async function save(wpId: number, ficha: Partial<Ficha>) {
  await saveFicha(await idOf(wpId), makeFicha(ficha), { model: 'm', version: 'v2', rawHash: 'h', sourcesHash: 's' });
}

type Seed = { publishedOn: string; ficha?: Partial<Ficha> };

async function seed(t: TestContext, entries: Seed[]) {
  await ingestWith(t, { pages: [postsPublishedOn(...entries.map((entry) => entry.publishedOn))] });
  for (const [index, { ficha }] of entries.entries()) {
    if (ficha) await save(10 + index, ficha);
  }
}

async function brasiliaDayAgo(interval: string): Promise<string> {
  const result = await db.execute<{ day: string }>(
    sql`select ((now() at time zone 'America/Sao_Paulo')::date - ${interval}::interval)::date::text as day`,
  );
  return result.rows[0]!.day;
}

describe('GET /oportunidades', () => {
  test('lista os cards de intercâmbio por padrão, com os campos da ficha', async (t) => {
    await ingestWith(t, {
      pages: [
        [
          makeWordPressPost({ id: 10, date_gmt: '2026-10-01T12:00:00', title: { rendered: 'Edital &#8211; Portugal' } }),
          makeWordPressPost({ id: 11, date_gmt: '2026-11-23T14:27:11' }),
        ],
      ],
    });
    await save(10, {
      countries: ['PT'],
      opensAt: '2026-10-01',
      deadline: '2999-01-31',
      scholarship: 'sim',
      audience: ['graduacao'],
      ufscSelection: true,
      summary: 'Intercâmbio em Lisboa',
    });

    const body = await getPage();

    assert.deepEqual(body.items, [
      {
        id: 10001,
        title: 'Edital – Portugal',
        kind: 'intercambio',
        summary: 'Intercâmbio em Lisboa',
        publishedAt: '2026-10-01',
        opensAt: '2026-10-01',
        deadline: '2999-01-31',
        status: 'aberta',
        countries: ['PT'],
        scholarship: 'sim',
        audience: ['graduacao'],
        ufscSelection: true,
        languages: [],
        online: false,
      },
    ]);
  });

  test('tipo=nao_processadas mostra as sem ficha, com listas vazias e falso no lugar de nulo', async (t) => {
    await seed(t, [{ publishedOn: '2026-10-01' }]);

    const [item] = (await getPage('?tipo=nao_processadas')).items;

    assert.deepEqual(
      { ...item, title: undefined },
      {
        id: 10001,
        title: undefined,
        kind: 'nao_processadas',
        summary: null,
        publishedAt: '2026-10-01',
        opensAt: null,
        deadline: null,
        status: 'sem_ficha',
        countries: [],
        scholarship: null,
        audience: [],
        ufscSelection: false,
        languages: [],
        online: false,
      },
    );
  });

  test('divide em páginas e informa o total', async (t) => {
    await seed(t, [{ publishedOn: '2026-01-01' }, { publishedOn: '2026-02-01' }, { publishedOn: '2026-03-01' }]);

    const first = await getPage('?tipo=nao_processadas&page=1&pageSize=2');
    const second = await getPage('?tipo=nao_processadas&page=2&pageSize=2');

    assert.deepEqual(ids(first), [12, 11]);
    assert.deepEqual(
      { ...second, items: ids(second) },
      { items: [10], page: 2, pageSize: 2, total: 3, totalPages: 2 },
    );
  });

  test('usa a página 1 com 20 itens quando a página não é informada', async (t) => {
    await seed(t, [{ publishedOn: '2026-01-01' }]);

    const body = await getPage('?tipo=nao_processadas');

    assert.deepEqual({ ...body, items: ids(body) }, { items: [10], page: 1, pageSize: 20, total: 1, totalPages: 1 });
  });

  test('responde página vazia, com o total real, quando a página passa do fim', async (t) => {
    await seed(t, [{ publishedOn: '2026-01-01' }]);

    const body = await getPage('?tipo=nao_processadas&page=5');

    assert.deepEqual(body, { items: [], page: 5, pageSize: 20, total: 1, totalPages: 1 });
  });

  test('não mostra oportunidades removidas do site', async (t) => {
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 10 }), makeWordPressPost({ id: 11 })]] });
    await ingestWith(t, { pages: [[makeWordPressPost({ id: 10 })]] });

    const body = await getPage('?tipo=nao_processadas');

    assert.deepEqual(ids(body), [10]);
    assert.equal(body.total, 1);
  });

  test('deixa a CDN guardar a lista por 1 hora e servir a cópia antiga enquanto atualiza', async () => {
    const res = await fetch(`${baseUrl}/oportunidades`);

    assert.equal(res.headers.get('cache-control'), CDN_CACHE);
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

async function seedExchanges(t: TestContext) {
  const recent = await brasiliaDayAgo('1 month');
  await seed(t, [
    { publishedOn: recent, ficha: { countries: ['FR'], deadline: '2999-02-28', scholarship: 'sim', ufscSelection: true } },
    { publishedOn: '2026-02-01', ficha: { countries: ['FR', 'DE'], deadline: '2000-01-31', scholarship: 'sim' } },
    { publishedOn: await brasiliaDayAgo('2 months'), ficha: { countries: ['DE'], scholarship: 'nao' } },
    { publishedOn: '2026-04-01', ficha: { countries: ['DE'], deadline: '2000-01-31' } },
    { publishedOn: '2026-01-01', ficha: { countries: [], deadline: '2999-01-31', scholarship: 'nao' } },
    { publishedOn: await brasiliaDayAgo('1 year'), ficha: { countries: ['IT'] } },
  ]);
}

describe('GET /oportunidades com filtros', () => {
  test('em_aberto esconde as encerradas e as sem prazo antigas; abertas primeiro, pelo prazo mais próximo', async (t) => {
    await seedExchanges(t);

    const body = await getPage('?situacao=em_aberto');

    assert.deepEqual(ids(body), [14, 10, 12]);
    assert.equal(body.total, 3);
  });

  test('todas mostra tudo, das publicações mais recentes para as mais antigas', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(ids(await getPage('?situacao=todas')), [10, 12, 13, 11, 14, 15]);
  });

  test('todas é o padrão', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(ids(await getPage('?situacao=todas')), ids(await getPage()));
  });

  test('em_aberto ainda mostra a sem prazo publicada há exatamente 6 meses, e não a de um dia antes', async (t) => {
    await seed(t, [
      { publishedOn: await brasiliaDayAgo('6 months'), ficha: {} },
      { publishedOn: await brasiliaDayAgo('6 months 1 day'), ficha: {} },
    ]);

    assert.deepEqual(ids(await getPage('?situacao=em_aberto')), [10]);
  });

  test('a regra dos 6 meses vale também para as sem ficha', async (t) => {
    await seed(t, [{ publishedOn: await brasiliaDayAgo('1 month') }, { publishedOn: await brasiliaDayAgo('7 months') }]);

    assert.deepEqual(ids(await getPage('?tipo=nao_processadas&situacao=em_aberto')), [10]);
    assert.deepEqual(ids(await getPage('?tipo=nao_processadas&situacao=todas')), [10, 11]);
  });

  test('tipo separa as abas', async (t) => {
    await seed(t, [
      { publishedOn: '2026-01-01', ficha: { kind: 'intercambio' } },
      { publishedOn: '2026-02-01', ficha: { kind: 'cursos_descontos', languages: ['ingles'] } },
      { publishedOn: '2026-03-01', ficha: { kind: 'eventos_premios', online: true } },
    ]);

    assert.deepEqual(ids(await getPage('?tipo=intercambio')), [10]);
    assert.deepEqual(ids(await getPage('?tipo=cursos_descontos')), [11]);
    assert.deepEqual(ids(await getPage('?tipo=eventos_premios')), [12]);
  });

  test('tipo=tudo junta as abas e respeita os outros filtros', async (t) => {
    await seed(t, [
      { publishedOn: '2026-01-01', ficha: { kind: 'intercambio', scholarship: 'sim' } },
      { publishedOn: '2026-02-01', ficha: { kind: 'cursos_descontos', scholarship: 'nao' } },
      { publishedOn: '2026-03-01', ficha: { kind: 'eventos_premios', scholarship: 'sim' } },
    ]);

    assert.deepEqual(ids(await getPage('?tipo=tudo')), [12, 11, 10]);
    assert.deepEqual(ids(await getPage('?tipo=tudo&bolsa=sim')), [12, 10]);
    const options = await fetch(`${baseUrl}/oportunidades/filtros?tipo=tudo`);
    assert.equal((await options.json()).scholarship, 2);
  });

  test('pais mostra as oportunidades que incluem o país, mesmo com outros países juntos', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(ids(await getPage('?pais=FR')), [10, 11]);
  });

  test('bolsa=sim mostra só as que têm bolsa', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(ids(await getPage('?bolsa=sim')), [10, 11]);
  });

  test('selecao_ufsc=sim mostra só as com seleção da UFSC', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(ids(await getPage('?selecao_ufsc=sim')), [10]);
  });

  test('idioma e online filtram os cursos e os eventos', async (t) => {
    await seed(t, [
      { publishedOn: '2026-01-01', ficha: { kind: 'cursos_descontos', languages: ['ingles', 'frances'] } },
      { publishedOn: '2026-02-01', ficha: { kind: 'cursos_descontos', languages: ['espanhol'] } },
      { publishedOn: '2026-03-01', ficha: { kind: 'eventos_premios', online: true } },
      { publishedOn: '2026-04-01', ficha: { kind: 'eventos_premios' } },
    ]);

    assert.deepEqual(ids(await getPage('?tipo=cursos_descontos&idioma=ingles')), [10]);
    assert.deepEqual(ids(await getPage('?tipo=eventos_premios&online=sim')), [12]);
  });

  test('combina os filtros, e o total e as páginas contam só o que passou', async (t) => {
    await seedExchanges(t);

    const body = await getPage('?situacao=em_aberto&pais=DE&pageSize=1');

    assert.deepEqual({ ...body, items: ids(body) }, { items: [12], page: 1, pageSize: 1, total: 1, totalPages: 1 });
  });

  for (const query of [
    '?situacao=aberta',
    '?situacao=encerradas',
    '?tipo=outro',
    '?pais=fr',
    '?pais=FRA',
    '?bolsa=nao',
    '?selecao_ufsc=nao',
    '?idioma=latim',
    '?online=nao',
    '?pais=FR&pais=DE',
  ]) {
    test(`recusa filtros inválidos (${query})`, async () => {
      for (const path of ['/oportunidades', '/oportunidades/filtros']) {
        const res = await fetch(`${baseUrl}${path}${query}`);

        assert.equal(res.status, 400);
        assert.match((await res.json()).error, /situacao|tipo|pais|bolsa|idioma|online|selecao_ufsc/);
        assert.doesNotMatch(res.headers.get('cache-control') ?? '', /s-maxage/);
      }
    });
  }
});

describe('GET /oportunidades/filtros', () => {
  async function getOptions(query = '') {
    const res = await fetch(`${baseUrl}/oportunidades/filtros${query}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), CDN_CACHE);
    return res.json();
  }

  test('traz todas as chaves com zero quando não há nada', async () => {
    assert.deepEqual(await getOptions(), {
      kinds: { intercambio: 0, cursos_descontos: 0, eventos_premios: 0, auxilios: 0, nao_processadas: 0 },
      statuses: { em_aberto: 0, todas: 0 },
      countries: [],
      languages: [],
      scholarship: 0,
      ufscSelection: 0,
      online: 0,
    });
  });

  test('conta cada opção, com os países mais frequentes primeiro', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(await getOptions(), {
      kinds: { intercambio: 6, cursos_descontos: 0, eventos_premios: 0, auxilios: 0, nao_processadas: 0 },
      statuses: { em_aberto: 3, todas: 6 },
      countries: [
        { code: 'DE', total: 3 },
        { code: 'FR', total: 2 },
        { code: 'IT', total: 1 },
      ],
      languages: [],
      scholarship: 2,
      ufscSelection: 1,
      online: 0,
    });
  });

  test('cada contagem respeita os outros filtros, e não o próprio', async (t) => {
    await seedExchanges(t);

    assert.deepEqual(await getOptions('?situacao=em_aberto&pais=DE&bolsa=sim'), {
      kinds: { intercambio: 3, cursos_descontos: 0, eventos_premios: 0, auxilios: 0, nao_processadas: 0 },
      statuses: { em_aberto: 0, todas: 1 },
      countries: [{ code: 'FR', total: 1 }],
      languages: [],
      scholarship: 0,
      ufscSelection: 0,
      online: 0,
    });
  });

  test('as abas respeitam só a situação; idiomas e online respeitam a aba', async (t) => {
    await seed(t, [
      { publishedOn: '2026-01-01', ficha: { kind: 'cursos_descontos', languages: ['ingles', 'frances'] } },
      { publishedOn: '2026-02-01', ficha: { kind: 'cursos_descontos', languages: ['ingles'], online: true } },
      { publishedOn: '2026-03-01', ficha: { kind: 'eventos_premios', online: true, deadline: '2000-01-31' } },
    ]);

    const body = await getOptions('?tipo=cursos_descontos&idioma=frances');

    assert.deepEqual(body.kinds, { intercambio: 0, cursos_descontos: 2, eventos_premios: 1, auxilios: 0, nao_processadas: 0 });
    assert.deepEqual(body.statuses, { em_aberto: 0, todas: 1 });
    assert.deepEqual(body.languages, [
      { code: 'ingles', total: 2 },
      { code: 'frances', total: 1 },
    ]);
    assert.equal(body.online, 0);
  });
});

describe('GET /oportunidades/:id', () => {
  const EDITAL = 'https://sinter.ufsc.br/files/edital.pdf';

  async function getDetail(id: number | string) {
    const res = await fetch(`${baseUrl}/oportunidades/${id}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), CDN_CACHE);
    return res.json();
  }

  test('devolve a ficha completa com o link e as fontes', async (t) => {
    const post = makeWordPressPost({
      id: 10,
      date_gmt: '2026-10-01T12:00:00',
      content: { rendered: `<a href="${EDITAL}">Edital</a>` },
    });
    await ingestWith(t, { pages: [[post]], documents: { [EDITAL]: pdfReply('Texto') } });
    const details = {
      benefits: ['Bolsa'],
      eligibility: 'Ter 40% do curso',
      eligibleCourses: ['Engenharia'],
      steps: ['Inscrever-se'],
      vacancies: 3,
      contact: 'sinter@contato.ufsc.br',
      applyUrl: 'https://exemplo.org/inscricao',
      deadline: '2999-01-31',
      deadlineEvidence: 'até 31/01/2999',
    };
    await save(10, details);

    assert.deepEqual(await getDetail(10001), {
      id: 10001,
      title: post.title.rendered,
      kind: 'intercambio',
      summary: 'Resumo',
      publishedAt: '2026-10-01',
      opensAt: null,
      status: 'aberta',
      countries: [],
      scholarship: 'nao_informado',
      audience: [],
      ufscSelection: false,
      languages: [],
      online: false,
      link: post.link,
      ...details,
      sources: [
        { kind: 'publicacao', title: post.title.rendered, url: post.link, textAvailable: true },
        { kind: 'edital', title: 'Edital', url: EDITAL, textAvailable: true },
      ],
      previousEditions: [],
      usualOpenings: [],
    });
  });

  test('sem ficha, devolve listas vazias e nulos', async (t) => {
    await seed(t, [{ publishedOn: '2026-10-01' }]);

    const body = await getDetail(10001);

    assert.deepEqual(
      [body.benefits, body.eligibleCourses, body.steps, body.previousEditions, body.eligibility, body.vacancies],
      [[], [], [], [], null, null],
    );
  });

  test('edições anteriores são do mesmo programa, publicadas antes, as 5 mais recentes primeiro', async (t) => {
    const elap = { program: 'elap' } as const;
    await seed(t, [
      { publishedOn: '2020-01-01', ficha: elap },
      { publishedOn: '2021-01-01', ficha: elap },
      { publishedOn: '2022-01-01', ficha: elap },
      { publishedOn: '2023-01-01', ficha: elap },
      { publishedOn: '2024-01-01', ficha: elap },
      { publishedOn: '2025-01-01', ficha: { ...elap, opensAt: '2025-01-02', deadline: '2025-02-01' } },
      { publishedOn: '2025-06-01', ficha: { program: 'uhk' } },
      { publishedOn: '2026-01-01', ficha: elap },
      { publishedOn: '2026-06-01', ficha: elap },
    ]);

    const { previousEditions } = await getDetail(await idOf(17));

    assert.deepEqual(ids({ items: previousEditions }), [15, 14, 13, 12, 11]);
    assert.deepEqual(
      { ...previousEditions[0], title: undefined },
      { id: await idOf(15), title: undefined, opensAt: '2025-01-02', deadline: '2025-02-01' },
    );
  });

  test('estima quando costuma abrir pelas edições do mesmo programa', async (t) => {
    const years = [new Date().getUTCFullYear() - 1, new Date().getUTCFullYear() - 2];
    await seed(
      t,
      years.map((year) => ({
        publishedOn: `${year}-04-22`,
        ficha: { program: 'elap', opensAt: `${year}-04-22`, deadline: `${year}-05-20` } as const,
      })),
    );

    assert.deepEqual((await getDetail(10001)).usualOpenings, ['fim de abril']);
  });

  test('sem programa não há edições anteriores', async (t) => {
    await seed(t, [
      { publishedOn: '2025-01-01', ficha: {} },
      { publishedOn: '2026-01-01', ficha: {} },
    ]);

    assert.deepEqual((await getDetail(10002)).previousEditions, []);
  });

  test('responde 404 para a publicação que foi agrupada em outra', async (t) => {
    await seed(t, [
      { publishedOn: '2026-01-01', ficha: {} },
      { publishedOn: '2026-02-01', ficha: { publicationKind: 'retificacao' } },
    ]);
    const [main, amendment] = [await idOf(10), await idOf(11)];
    await db.transaction((tx) => savePrincipals(tx, new Map([[amendment, main]])));

    assert.equal((await fetch(`${baseUrl}/oportunidades/${amendment}`)).status, 404);
  });

  for (const id of ['999999', '0', '-1', 'abc', '1.5', '1e3', '2147483648', '99999999999999999999']) {
    test(`responde 404 em JSON, sem cache (${id})`, async () => {
      const res = await fetch(`${baseUrl}/oportunidades/${id}`);

      assert.equal(res.status, 404);
      assert.equal(typeof (await res.json()).error, 'string');
      assert.doesNotMatch(res.headers.get('cache-control') ?? '', /s-maxage/);
    });
  }
});

describe('GET /oportunidades/agenda.ics', () => {
  async function getCalendar(path: string) {
    const res = await fetch(`${baseUrl}/oportunidades${path}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'text/calendar; charset=utf-8');
    assert.equal(res.headers.get('cache-control'), CDN_CACHE);
    return (await res.text()).replaceAll('\r\n ', '');
  }

  const eventIds = (calendar: string) =>
    [...calendar.matchAll(/UID:oportunidade-(\d+)-prazo@sia/g)].map((match) => Number(match[1]) - INTERNAL_ID_OFFSET);

  async function seedDeadlines(t: TestContext) {
    await seed(t, [
      {
        publishedOn: '2026-01-01',
        ficha: { countries: ['FR'], deadline: '2999-02-28', scholarship: 'sim', ufscSelection: true },
      },
      {
        publishedOn: '2026-02-01',
        ficha: { kind: 'cursos_descontos', languages: ['ingles'], deadline: '2999-01-31' },
      },
      { publishedOn: '2026-03-01', ficha: { kind: 'eventos_premios', online: true, deadline: '2999-03-31' } },
      { publishedOn: '2026-04-01', ficha: { deadline: '2000-01-31' } },
      { publishedOn: '2026-05-01', ficha: {} },
      { publishedOn: '2026-06-01' },
    ]);
  }

  test('sem tipo, traz as abertas com prazo de todas as abas, pelo prazo mais próximo', async (t) => {
    await seedDeadlines(t);

    assert.deepEqual(eventIds(await getCalendar('/agenda.ics')), [11, 10, 12]);
  });

  test('aceita os mesmos filtros da lista', async (t) => {
    await seedDeadlines(t);

    for (const [query, expected] of [
      ['tipo=intercambio', [10]],
      ['pais=FR', [10]],
      ['bolsa=sim', [10]],
      ['selecao_ufsc=sim', [10]],
      ['idioma=ingles', [11]],
      ['online=sim', [12]],
      ['situacao=todas', [11, 10, 12]],
    ] as const) {
      assert.deepEqual(eventIds(await getCalendar(`/agenda.ics?${query}`)), expected, query);
    }
  });

  test('usa o link oficial e o trecho do prazo, e inclui o prazo de hoje em Brasília', async (t) => {
    const today = await brasiliaDayAgo('0 days');
    await seed(t, [{ publishedOn: '2026-01-01', ficha: { deadline: today, deadlineEvidence: 'até hoje às 17h' } }]);
    const { link } = await (await fetch(`${baseUrl}/oportunidades/10001`)).json();

    const calendar = await getCalendar('/agenda.ics');

    assert.ok(calendar.includes(`URL:${link}\r\n`));
    assert.match(calendar, /até hoje às 17h/);
    assert.match(calendar, new RegExp(`DTSTART;VALUE=DATE:${today.replaceAll('-', '')}`));
    assert.doesNotMatch(calendar, /Falta 1 semana/);
  });

  test('sem nada para mostrar, responde um calendário vazio', async () => {
    const calendar = await getCalendar('/agenda.ics');

    assert.match(calendar, /^BEGIN:VCALENDAR\r\n[^]*END:VCALENDAR\r\n$/);
    assert.doesNotMatch(calendar, /VEVENT/);
  });

  test('recusa filtros inválidos, sem cache', async () => {
    const res = await fetch(`${baseUrl}/oportunidades/agenda.ics?tipo=outro`);

    assert.equal(res.status, 400);
    assert.doesNotMatch(res.headers.get('cache-control') ?? '', /s-maxage/);
  });

  test('/:id/agenda.ics traz só aquela oportunidade', async (t) => {
    await seedDeadlines(t);

    assert.deepEqual(eventIds(await getCalendar(`/${await idOf(10)}/agenda.ics`)), [10]);
  });

  test('/:id/agenda.ics responde 404 sem prazo aberto ou sem a oportunidade', async (t) => {
    await seedDeadlines(t);
    const closedOrUnknown = [await idOf(13), await idOf(14), await idOf(15), 999999, 'abc', '2147483648'];

    for (const id of closedOrUnknown) {
      const res = await fetch(`${baseUrl}/oportunidades/${id}/agenda.ics`);

      assert.equal(res.status, 404, String(id));
      assert.equal(typeof (await res.json()).error, 'string');
      assert.doesNotMatch(res.headers.get('cache-control') ?? '', /s-maxage/);
    }
  });
});

describe('categoria Auxílios', () => {
  const entries: Seed[] = [
    { publishedOn: '2026-01-01', ficha: { kind: 'auxilios', countries: ['BR'], scholarship: 'sim' } },
    { publishedOn: '2026-02-01', ficha: { kind: 'intercambio', countries: ['PT'] } },
  ];

  test('filtra por tipo e devolve o tipo no card e na ficha', async (t) => {
    await seed(t, entries);

    const body = await getPage('?tipo=auxilios');

    assert.deepEqual(ids(body), [10]);
    assert.equal(body.items[0].kind, 'auxilios');
    const detail = await (await fetch(`${baseUrl}/oportunidades/${body.items[0].id}`)).json();
    assert.equal(detail.kind, 'auxilios');
  });

  test('conta a aba, também quando está vazia', async (t) => {
    const countOf = async () => (await (await fetch(`${baseUrl}/oportunidades/filtros`)).json()).kinds.auxilios;
    assert.equal(await countOf(), 0);

    await seed(t, entries);

    assert.equal(await countOf(), 1);
  });
});
