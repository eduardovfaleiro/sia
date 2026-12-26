import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { findProblems } from '../../../src/modules/verificacao/index.ts';

const targets = { apiUrl: 'https://api.teste', siteUrl: 'https://site.teste' };

type Answers = Record<string, () => Response>;

const json = (body: unknown, status = 200) => () => Response.json(body, { status });
const text = (body: string, status = 200) => () => new Response(body, { status });

const healthy: Answers = {
  'https://api.teste/health': json({ status: 'ok' }),
  'https://site.teste/': text('<h1>Oportunidades internacionais</h1><h2>Bolsa</h2>'),
  'https://site.teste/agenda.ics': text('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'),
  'https://api.teste/oportunidades/filtros?situacao=em_aberto': json({ kinds: { intercambio: 1, nao_processadas: 0 } }),
  'https://api.teste/oportunidades/filtros?situacao=todas': json({ kinds: { intercambio: 9, nao_processadas: 2 } }),
  'https://api.teste/mcp': json({ result: { tools: [{ name: 'listar_oportunidades' }] } }),
  'https://api.teste/oportunidades?situacao=em_aberto&tipo=intercambio&pageSize=50': json({
    items: [{ id: 7, title: 'Bolsa', deadline: '2027-01-10' }],
  }),
  'https://api.teste/oportunidades/7': json({ applyUrl: 'https://inscricao.teste/' }),
  'https://inscricao.teste/': text('ok'),
};

function problemsWith(t: TestContext, changes: Answers = {}) {
  const answers = { ...healthy, ...changes };
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const answer = answers[String(input)];
    return answer ? answer() : Response.json({ items: [] });
  });
  return findProblems(targets, new Date('2026-12-25T12:00:00Z'));
}

describe('findProblems', () => {
  test('com tudo funcionando, não acusa nada', async (t) => {
    assert.deepEqual(await problemsWith(t), []);
  });

  test('acusa banco fora do ar e continua as outras verificações', async (t) => {
    const problems = await problemsWith(t, {
      'https://api.teste/health': json({ status: 'degraded' }, 404),
      'https://site.teste/agenda.ics': text('Não foi possível carregar a agenda', 404),
    });

    assert.equal(problems.length, 2);
    assert.match(problems[0]!, /API e banco.*404/);
    assert.match(problems[1]!, /Agenda.*404/);
  });

  test('acusa a página que abre mostrando a mensagem de erro', async (t) => {
    const problems = await problemsWith(t, { 'https://site.teste/': text('Não foi possível carregar as oportunidades') });

    assert.match(problems.join('\n'), /Site/);
  });

  test('acusa lista vazia e acúmulo de publicações sem ficha', async (t) => {
    const problems = await problemsWith(t, {
      'https://api.teste/oportunidades/filtros?situacao=em_aberto': json({ kinds: { intercambio: 0 } }),
      'https://api.teste/oportunidades/filtros?situacao=todas': json({ kinds: { intercambio: 9, nao_processadas: 11 } }),
    });

    assert.match(problems.join('\n'), /nenhuma oportunidade em aberto/);
    assert.match(problems.join('\n'), /11 publicações/);
  });

  test('acusa MCP sem as ferramentas', async (t) => {
    const problems = await problemsWith(t, { 'https://api.teste/mcp': json({ result: { tools: [] } }) });

    assert.match(problems.join('\n'), /MCP/);
  });

  test('acusa prazo distante demais e link de inscrição que não existe', async (t) => {
    const problems = await problemsWith(t, {
      'https://api.teste/oportunidades?situacao=em_aberto&tipo=intercambio&pageSize=50': json({
        items: [{ id: 7, title: 'Bolsa', deadline: '2029-01-10' }],
      }),
      'https://inscricao.teste/': text('sumiu', 404),
    });

    assert.match(problems.join('\n'), /Bolsa \(7\).*2029-01-10/);
    assert.match(problems.join('\n'), /Bolsa \(7\).*inscrição.*404/);
  });

  test('confere também os auxílios em aberto', async (t) => {
    const problems = await problemsWith(t, {
      'https://api.teste/oportunidades?situacao=em_aberto&tipo=auxilios&pageSize=50': json({
        items: [{ id: 8, title: 'Auxílio', deadline: '2029-01-10' }],
      }),
      'https://api.teste/oportunidades/8': json({ applyUrl: null }),
    });

    assert.match(problems.join('\n'), /Auxílio \(8\).*2029-01-10/);
  });

  test('site de fora que recusa robôs ou não responde não é problema nosso', async (t) => {
    const problems = await problemsWith(t, {
      'https://inscricao.teste/': () => {
        throw new TypeError('fetch failed');
      },
    });

    assert.deepEqual(problems, []);
    assert.deepEqual(await problemsWith(t, { 'https://inscricao.teste/': text('não', 403) }), []);
  });
});
