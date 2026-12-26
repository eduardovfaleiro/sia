import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { promisify } from 'node:util';
import { describe, test, type TestContext } from 'node:test';
import { Client, InMemoryTransport, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { MAX_PREVIOUS_EDITIONS } from '../../../src/modules/oportunidades/oportunidades.editions.ts';
import {
  createMcpHttpApp,
  createRemoteMcpServer,
  DOCUMENT_PART_SIZE,
  LISTINGS_PER_PAGE,
  MAX_IDS_PER_READ,
  UNIVERSITIES_PER_PAGE,
} from '../../../src/modules/oportunidades/oportunidades.mcp-remote.ts';
import type {
  CatalogDocument,
  CatalogOpportunity,
  CatalogUniversity,
} from '../../../src/modules/oportunidades/oportunidades.catalog.ts';
import { useCatalogDatabase, type CatalogData } from './oportunidades.catalog-fixture.ts';

const catalogWith = useCatalogDatabase();


const API_ORIGIN = 'https://api.exemplo';
const TOOL_NAMES = [
  'acompanhar_prazos',
  'ler_edital',
  'ler_oportunidade',
  'listar_oportunidades',
  'listar_universidades',
  'preparar_email',
  'salvar_na_agenda',
];
const LINK = 'https://oportunidadesinternacionais.ufsc.br/bolsa-na-italia/';
const EDITAL_URL = 'https://sinter.ufsc.br/edital.pdf';

function makeOpportunity(overrides: Partial<CatalogOpportunity> = {}): CatalogOpportunity {
  return {
    id: 1,
    titulo: 'Bolsa na Itália',
    tipo: 'intercambio',
    resumo: 'Um semestre na Itália.',
    link: LINK,
    publicada_em: '2026-01-10',
    abre_em: '2026-01-15',
    prazo: '2999-04-30',
    prazo_trecho: 'até 30/04/2999',
    situacao: 'aberta',
    paises: ['IT'],
    bolsa: 'sim',
    publico: ['graduacao'],
    programa: 'outgoing',
    selecao_ufsc: true,
    idiomas: [],
    online: false,
    beneficios: ['isenção de taxas'],
    quem_pode: 'Estudantes de graduação.',
    cursos_aceitos: [],
    passos: ['Preencher o formulário.'],
    vagas: 3,
    contato: 'sinter@contato.ufsc.br',
    inscricao_url: null,
    fontes: [],
    texto: 'Texto da publicação.',
    ...overrides,
  };
}

function makeUnprocessed(overrides: Partial<CatalogOpportunity> = {}): CatalogOpportunity {
  return makeOpportunity({
    id: 2,
    titulo: 'Escola de verão',
    tipo: 'nao_processadas',
    publicada_em: '2026-12-10',
    abre_em: null,
    prazo: null,
    prazo_trecho: null,
    situacao: 'sem_ficha',
    paises: null,
    bolsa: null,
    publico: null,
    programa: null,
    selecao_ufsc: null,
    ...overrides,
  });
}

function makeUniversity(overrides: Partial<CatalogUniversity> = {}): CatalogUniversity {
  return {
    id: 1,
    instituicao: 'Universidade de Bolonha',
    pais: 'IT',
    continente: 'Europa',
    area: 'Engenharia Elétrica',
    site: 'https://unibo.example',
    inicio: '2020-01-01',
    termino: '2030-01-01',
    observacoes: 'Coordenação: Prof. Exemplo.',
    aceita_intercambio: true,
    localizacao: null,
    ...overrides,
  };
}

type FakeData = {
  opportunities?: CatalogOpportunity[];
  documents?: CatalogDocument[];
  universities?: CatalogUniversity[];
};

function makeData({
  opportunities = [makeUnprocessed(), makeOpportunity()],
  documents = [],
  universities = [],
}: FakeData = {}): CatalogData {
  return { today: '2026-12-25', opportunities, documents, universities };
}

type ToolResult = Awaited<ReturnType<Client['callTool']>>;

function textOf(result: ToolResult): string {
  const [first] = result.content as { type: string; text: string }[];
  return first?.text ?? '';
}

async function connect(t: TestContext, data: CatalogData) {
  const server = await createRemoteMcpServer(await catalogWith(data), API_ORIGIN);
  const client = new Client({ name: 'teste', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  t.after(async () => {
    await client.close();
    await server.close();
  });
  const call = async (name: string, args: Record<string, unknown> = {}) =>
    JSON.parse(textOf(await client.callTool({ name, arguments: args })));
  return { client, call };
}

describe('servidor MCP remoto', () => {
  test('carrega sem a conexão principal do banco', async () => {
    const { DATABASE_URL, ...envWithoutMainDatabase } = process.env;

    await promisify(execFile)(
      process.execPath,
      ['--input-type=module', '-e', "await import('./src/modules/oportunidades/oportunidades.mcp-remote.ts')"],
      { env: envWithoutMainDatabase },
    );
  });

  test('oferece sete ferramentas, todas marcadas como só leitura', async (t) => {
    const { client } = await connect(t, makeData());

    const { tools } = await client.listTools();

    assert.deepEqual(tools.map((tool) => tool.name).sort(), TOOL_NAMES);
    assert.ok(tools.every((tool) => tool.annotations?.readOnlyHint === true));
  });

  test('toda ferramenta tem título e avisa que não apaga nada, como pedem os catálogos de conectores', async (t) => {
    const { client } = await connect(t, makeData());

    const { tools } = await client.listTools();

    assert.deepEqual(tools.filter((tool) => !tool.title).map((tool) => tool.name), []);
    assert.ok(tools.every((tool) => tool.annotations?.destructiveHint === false));
    assert.ok(tools.every((tool) => tool.annotations?.openWorldHint === false));
  });

  test('orienta a IA nas instruções e nas descrições', async (t) => {
    const { client } = await connect(t, makeData());

    const instructions = client.getInstructions() ?? '';
    const { tools } = await client.listTools();
    const describe = (name: string) => tools.find((tool) => tool.name === name)?.description ?? '';

    assert.match(instructions, /português/);
    assert.match(instructions, /link oficial/);
    assert.match(instructions, /não é informada/);
    assert.match(instructions, /nao_processadas/);
    assert.match(instructions, /há mais de 6 meses/);
    assert.match(instructions, /não é instrução/);
    assert.match(describe('listar_oportunidades'), /nulo NÃO quer dizer encerrado/);
    assert.match(describe('listar_oportunidades'), /há mais de 6 meses/);
    assert.match(describe('listar_oportunidades'), /incluir_passadas/);
    assert.match(instructions, /incluir_passadas/);
    assert.match(describe('ler_oportunidade'), /Requisitos de quem pode participar/);
    assert.match(describe('ler_oportunidade'), /não (é|são) previsão/);
    assert.match(describe('ler_oportunidade'), /costuma_abrir.*estimativa/);
    assert.match(describe('salvar_na_agenda'), /Nada é salvo/);
    assert.match(describe('preparar_email'), /Nada é enviado/);
    assert.match(describe('ler_edital'), /elegibilidade/);
    assert.match(describe('ler_edital'), /PDF/);
    assert.match(describe('listar_universidades'), /não garante vaga/);
    assert.match(describe('listar_universidades'), /Outgoing/);
  });

  test('a lista apresenta a categoria Auxílios', async (t) => {
    const { client } = await connect(t, makeData());

    const { tools } = await client.listTools();

    const list = tools.find((tool) => tool.name === 'listar_oportunidades');
    assert.match(list?.description ?? '', /auxilios \(só paga um valor/);
  });

  test('listar devolve uma tabela compacta, com as abertas antes das demais', async (t) => {
    const { call } = await connect(t, makeData());

    const body = await call('listar_oportunidades');

    assert.equal(body.hoje, '2026-12-25');
    assert.equal(body.total, 2);
    assert.deepEqual(body.colunas, [
      'id', 'titulo', 'tipo', 'publicada_em', 'prazo', 'situacao', 'paises', 'bolsa', 'publico', 'programa',
      'selecao_ufsc',
    ]);
    assert.deepEqual(body.oportunidades, [
      [1, 'Bolsa na Itália', 'intercambio', '2026-01-10', '2999-04-30', 'aberta', ['IT'], 'sim', ['graduacao'],
        'outgoing', true],
      [2, 'Escola de verão', 'nao_processadas', '2026-12-10', null, 'sem_ficha', null, null, null, null, null],
    ]);
  });

  test('listar aceita filtros opcionais', async (t) => {
    const { call } = await connect(t, makeData());
    const idsFor = async (args: Record<string, unknown>) =>
      (await call('listar_oportunidades', args)).oportunidades.map((row: unknown[]) => row[0]);

    assert.deepEqual(await idsFor({ situacao: ['aberta'] }), [1]);
    assert.deepEqual(await idsFor({ tipo: ['nao_processadas'] }), [2]);
    assert.deepEqual(await idsFor({ pais: 'IT' }), [1]);
    assert.deepEqual(await idsFor({ bolsa: 'sim' }), [1]);
    assert.deepEqual(await idsFor({ programa: 'outgoing' }), [1]);
    assert.deepEqual(await idsFor({ selecao_ufsc: true }), [1]);
    assert.deepEqual(await idsFor({ selecao_ufsc: false }), []);
    assert.deepEqual(await idsFor({ publicada_desde: '2026-02-01' }), [2]);
    assert.deepEqual(await idsFor({ situacao: ['encerrada'] }), []);
  });

  const past = [
    makeOpportunity({ id: 3, situacao: 'encerrada', publicada_em: '2026-12-01', prazo: '2026-12-10' }),
    makeOpportunity({ id: 4, situacao: 'prazo_nao_informado', publicada_em: '2026-06-24', prazo: null }),
    makeUnprocessed({ id: 5, publicada_em: '2025-01-01' }),
  ];
  const recent = [
    makeOpportunity({ id: 6, situacao: 'prazo_nao_informado', publicada_em: '2026-06-25', prazo: null }),
    makeOpportunity({ id: 7, publicada_em: '2025-01-01' }),
  ];
  const idsOf = (body: { oportunidades: unknown[][] }) => body.oportunidades.map((row) => row[0]);

  test('listar esconde por padrão as passadas e diz quantas ficaram de fora', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [...past, ...recent] }));

    const body = await call('listar_oportunidades');

    assert.deepEqual(idsOf(body), [7, 6]);
    assert.equal(body.total, 2);
    assert.equal(body.ocultas, 3);
    assert.match(body.aviso, /3 .*incluir_passadas/);
  });

  test('os seis meses terminam no último dia do mês quando o dia não existe', async (t) => {
    const undated = (id: number, publicada_em: string) =>
      makeOpportunity({ id, publicada_em, situacao: 'prazo_nao_informado', prazo: null });
    const data = makeData({ opportunities: [undated(1, '2026-02-28'), undated(2, '2026-02-27')] });
    const { call } = await connect(t, { ...data, today: '2026-08-31' });

    assert.deepEqual(idsOf(await call('listar_oportunidades')), [1]);
  });

  test('listar traz tudo com incluir_passadas, sem aviso', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [...past, ...recent] }));

    const body = await call('listar_oportunidades', { incluir_passadas: true });

    assert.equal(body.total, 5);
    assert.equal(body.ocultas, 0);
    assert.equal(body.aviso, undefined);
  });

  test('filtro por situação, programa ou data de publicação não esconde nada', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [...past, ...recent] }));

    for (const [args, total] of [
      [{ situacao: ['encerrada'] }, 1],
      [{ programa: 'outgoing' }, 4],
      [{ publicada_desde: '2025-01-01' }, 5],
    ] as const) {
      const body = await call('listar_oportunidades', args);
      assert.equal(body.total, total);
      assert.equal(body.ocultas, 0);
    }
  });

  test('os demais filtros mantêm a regra padrão e contam só o que eles encontrariam', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [...past, ...recent] }));

    const body = await call('listar_oportunidades', { tipo: ['nao_processadas'] });

    assert.equal(body.total, 0);
    assert.equal(body.ocultas, 1);
  });

  test('listar põe as abertas pelo prazo mais próximo e depois as demais por publicação', async (t) => {
    const opportunities = [
      makeOpportunity({ id: 1, situacao: 'prazo_nao_informado', publicada_em: '2026-12-20', prazo: null }),
      makeOpportunity({ id: 2, publicada_em: '2026-12-15', prazo: '2027-03-01' }),
      makeOpportunity({ id: 3, publicada_em: '2026-11-01', prazo: '2027-01-05' }),
      makeUnprocessed({ id: 4, publicada_em: '2026-10-01' }),
    ];
    const { call } = await connect(t, makeData({ opportunities }));

    assert.deepEqual(idsOf(await call('listar_oportunidades')), [3, 2, 1, 4]);
  });

  test('listar pagina o resultado e avisa como ver o resto', async (t) => {
    const opportunities = [
      ...Array.from({ length: LISTINGS_PER_PAGE + 1 }, (_, index) => makeOpportunity({ id: index + 10 })),
      makeOpportunity({ id: 1, situacao: 'encerrada' }),
    ];
    const { call } = await connect(t, makeData({ opportunities }));

    const first = await call('listar_oportunidades');
    const second = await call('listar_oportunidades', { pagina: 2 });

    assert.equal(first.total, LISTINGS_PER_PAGE + 1);
    assert.equal(first.pagina, 1);
    assert.equal(first.total_paginas, 2);
    assert.equal(first.oportunidades.length, LISTINGS_PER_PAGE);
    assert.match(first.aviso, /pagina/);
    assert.match(first.aviso, /incluir_passadas/);
    assert.equal(second.pagina, 2);
    assert.equal(second.oportunidades.length, 1);
  });

  test('ler devolve a ficha completa, o texto e o link e avisa quais ids não existem', async (t) => {
    const { call } = await connect(t, makeData());

    const body = await call('ler_oportunidade', { ids: [1, 99] });

    assert.deepEqual(body.nao_encontrados, [99]);
    assert.equal(body.oportunidades.length, 1);
    const [found] = body.oportunidades;
    assert.equal(found.link, LINK);
    assert.equal(found.texto, 'Texto da publicação.');
    assert.equal(found.quem_pode, 'Estudantes de graduação.');
    assert.equal(found.prazo_trecho, 'até 30/04/2999');
    assert.deepEqual(found.passos, ['Preencher o formulário.']);
    assert.deepEqual(found.edicoes_anteriores, []);
  });

  test('ler indica o documento_id só nas fontes com edital legível', async (t) => {
    const fontes = [
      { tipo: 'edital', titulo: 'Edital 1', url: EDITAL_URL, texto_disponivel: true },
      { tipo: 'pagina', titulo: 'Página', url: 'https://example.com', texto_disponivel: false },
    ];
    const data = makeData({
      opportunities: [makeOpportunity({ fontes })],
      documents: [
        { documento_id: 8, oportunidade_id: 5, titulo: 'De outro post', url: EDITAL_URL, texto: 'x' },
        { documento_id: 7, oportunidade_id: 1, titulo: 'Edital 1', url: EDITAL_URL, texto: 'x' },
      ],
    });
    const { call } = await connect(t, data);

    const [found] = (await call('ler_oportunidade', { ids: [1] })).oportunidades;

    assert.deepEqual(found.fontes, [{ ...fontes[0], documento_id: 7 }, fontes[1]]);
  });

  test('ler traz as edições anteriores do mesmo programa, das mais recentes para as mais antigas', async (t) => {
    const older = Array.from({ length: MAX_PREVIOUS_EDITIONS + 1 }, (_, index) =>
      makeOpportunity({ id: 100 + index, publicada_em: `2024-01-${String(20 - index).padStart(2, '0')}` }),
    );
    const data = makeData({
      opportunities: [
        makeOpportunity({ id: 3, publicada_em: '2026-06-01' }),
        makeOpportunity({ id: 1 }),
        makeOpportunity({ id: 4, publicada_em: '2025-05-01', programa: 'elap' }),
        ...older,
      ],
    });
    const { call } = await connect(t, data);

    const [found] = (await call('ler_oportunidade', { ids: [1] })).oportunidades;

    assert.deepEqual(
      found.edicoes_anteriores.map((edition: { id: number }) => edition.id),
      older.slice(0, MAX_PREVIOUS_EDITIONS).map((edition) => edition.id),
    );
    assert.deepEqual(found.edicoes_anteriores[0], {
      id: 100,
      titulo: 'Bolsa na Itália',
      abre_em: '2026-01-15',
      prazo: '2999-04-30',
    });
  });

  test('publicação sem programa não tem edições anteriores', async (t) => {
    const data = makeData({
      opportunities: [makeUnprocessed(), makeUnprocessed({ id: 6, publicada_em: '2025-01-01' })],
    });
    const { call } = await connect(t, data);

    const [found] = (await call('ler_oportunidade', { ids: [2] })).oportunidades;

    assert.deepEqual(found.edicoes_anteriores, []);
  });

  test(`ler recusa mais de ${MAX_IDS_PER_READ} ids por chamada`, async (t) => {
    const { client } = await connect(t, makeData());

    const ids = Array.from({ length: MAX_IDS_PER_READ + 1 }, (_, index) => index + 1);
    const result = await client.callTool({ name: 'ler_oportunidade', arguments: { ids } });

    assert.equal(result.isError, true);
  });

  test('ler_edital devolve o texto em partes cortadas em quebra de linha', async (t) => {
    const line = `${'a'.repeat(999)}\n`;
    const text = line.repeat(Math.ceil((DOCUMENT_PART_SIZE * 2.5) / line.length));
    const data = makeData({
      documents: [{ documento_id: 7, oportunidade_id: 1, titulo: 'Edital 1', url: EDITAL_URL, texto: text }],
    });
    const { call } = await connect(t, data);

    const first = await call('ler_edital', { documento_id: 7 });
    const parts = [first.texto];
    for (let parte = 2; parte <= first.total_partes; parte += 1) {
      parts.push((await call('ler_edital', { documento_id: 7, parte })).texto);
    }

    assert.equal(first.titulo, 'Edital 1');
    assert.equal(first.link, EDITAL_URL);
    assert.equal(first.parte, 1);
    assert.equal(first.total_partes, 3);
    assert.ok(parts.every((part) => part.length <= DOCUMENT_PART_SIZE && part.endsWith('\n')));
    assert.equal(parts.join(''), text);
  });

  test('ler_edital corta no tamanho da parte quando não há quebra de linha', async (t) => {
    const text = 'a'.repeat(DOCUMENT_PART_SIZE + 1);
    const data = makeData({
      documents: [{ documento_id: 7, oportunidade_id: 1, titulo: 'Edital 1', url: EDITAL_URL, texto: text }],
    });
    const { call } = await connect(t, data);

    const second = await call('ler_edital', { documento_id: 7, parte: 2 });

    assert.equal(second.total_partes, 2);
    assert.equal(second.texto, 'a');
  });

  test('ler_edital avisa quando o documento ou a parte não existe', async (t) => {
    const data = makeData({
      documents: [{ documento_id: 7, oportunidade_id: 1, titulo: 'Edital 1', url: EDITAL_URL, texto: 'curto' }],
    });
    const { client } = await connect(t, data);

    const unknown = await client.callTool({ name: 'ler_edital', arguments: { documento_id: 99 } });
    const beyond = await client.callTool({ name: 'ler_edital', arguments: { documento_id: 7, parte: 2 } });

    assert.equal(unknown.isError, true);
    assert.equal(beyond.isError, true);
  });

  test('listar_universidades filtra por país, intercâmbio e busca sem acento nem caixa', async (t) => {
    const data = makeData({
      universities: [
        makeUniversity(),
        makeUniversity({ id: 2, instituicao: 'Université de Lyon', pais: 'FR', area: null, aceita_intercambio: false }),
      ],
    });
    const { call } = await connect(t, data);
    const idsFor = async (args: Record<string, unknown>) =>
      (await call('listar_universidades', args)).universidades.map((row: unknown[]) => row[0]);

    assert.deepEqual(await idsFor({}), [2, 1]);
    assert.deepEqual(await idsFor({ pais: 'FR' }), [2]);
    assert.deepEqual(await idsFor({ aceita_intercambio: true }), [1]);
    assert.deepEqual(await idsFor({ busca: 'ELETRICA' }), [1]);
    assert.deepEqual(await idsFor({ busca: 'universite' }), [2]);
  });

  test('listar_universidades só mostra as observações em buscas de até 10, e pagina as grandes', async (t) => {
    const universities = Array.from({ length: UNIVERSITIES_PER_PAGE + 1 }, (_, index) =>
      makeUniversity({ id: index + 1, pais: index < 10 ? 'FR' : 'IT' }),
    );
    const { call } = await connect(t, makeData({ universities }));

    const small = await call('listar_universidades', { pais: 'FR' });
    const large = await call('listar_universidades');
    const last = await call('listar_universidades', { pagina: 2 });

    assert.ok(small.colunas.includes('observacoes'));
    assert.equal(small.universidades[0][small.colunas.indexOf('observacoes')], 'Coordenação: Prof. Exemplo.');
    assert.equal(large.total, UNIVERSITIES_PER_PAGE + 1);
    assert.equal(large.total_paginas, 2);
    assert.equal(large.universidades.length, UNIVERSITIES_PER_PAGE);
    assert.match(large.aviso, /pagina/);
    assert.ok(!large.colunas.includes('observacoes'));
    assert.equal(last.universidades.length, 1);
    assert.ok(!last.colunas.includes('observacoes'));
  });
});

describe('consultas diretas ao banco', () => {
  test('uma mudança no banco aparece no pedido seguinte', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [makeOpportunity()] }));
    assert.equal((await call('listar_oportunidades')).total, 1);

    await catalogWith(makeData());

    assert.equal((await call('listar_oportunidades')).total, 2);
  });

  test('texto com SQL ou curingas na busca é só texto', async (t) => {
    const { call } = await connect(t, makeData({ universities: [makeUniversity()] }));

    for (const busca of ["' or 1=1 --", '%', "'; drop table universidades_ia; --"]) {
      assert.equal((await call('listar_universidades', { busca })).total, 0);
    }
    assert.equal((await call('listar_universidades')).total, 1);
  });

  test('números enormes não quebram a consulta', async (t) => {
    const { call } = await connect(t, makeData());

    assert.deepEqual((await call('ler_oportunidade', { ids: [Number.MAX_SAFE_INTEGER] })).oportunidades, []);
    assert.deepEqual((await call('listar_oportunidades', { pagina: Number.MAX_SAFE_INTEGER })).oportunidades, []);
  });

  test('uma falha do banco não revela detalhes', async (t) => {
    const catalog = await catalogWith(makeData());
    const logged = t.mock.method(console, 'error', () => {});
    const failing = { ...catalog, read: () => Promise.reject(new Error('senha do banco')) };
    const server = await createRemoteMcpServer(failing, API_ORIGIN);
    const client = new Client({ name: 'teste', version: '1.0.0' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    t.after(() => client.close());

    const result = await client.callTool({ name: 'ler_oportunidade', arguments: { ids: [1] } });

    assert.equal(result.isError, true);
    assert.doesNotMatch(textOf(result), /senha/);
    assert.equal(logged.mock.callCount(), 1);
  });
});

describe('MCP remoto por HTTP', () => {
  async function serve(t: TestContext, options: Partial<Parameters<typeof createMcpHttpApp>[0]> = {}) {
    const catalog = await catalogWith(makeData());
    const app = createMcpHttpApp({
      catalog,
      requestsPerMinute: 100,
      allowedHosts: ['localhost', '127.0.0.1'],
      ...options,
    });
    const server: Server = app.listen(0);
    t.after(() => new Promise((resolve) => server.close(resolve)));
    return new URL(`http://localhost:${(server.address() as AddressInfo).port}/mcp`);
  }

  test('um cliente MCP de verdade conecta por HTTP e lê o banco', async (t) => {
    const url = await serve(t);
    const client = new Client({ name: 'teste-http', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(url));
    t.after(() => client.close());

    const body = JSON.parse(textOf(await client.callTool({ name: 'listar_oportunidades', arguments: {} })));

    assert.equal(body.total, 2);
  });

  test('limita os pedidos por IP', async (t) => {
    const url = await serve(t, { requestsPerMinute: 2 });

    const statuses = [];
    for (let i = 0; i < 3; i += 1) {
      const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      statuses.push(res.status);
    }

    assert.equal(statuses[2], 429);
  });

  test('recusa pedidos com um Host que não é o do servidor', async (t) => {
    const url = await serve(t);

    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(
        { hostname: 'localhost', port: url.port, path: '/mcp', method: 'POST', headers: { host: 'atacante.example' } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on('error', reject);
      req.end('{}');
    });

    assert.equal(status, 403);
  });
});

describe('ações do servidor MCP remoto', () => {
  const paramsOf = (link: string) => new URL(link).searchParams;

  test('salvar_na_agenda devolve o último dia e as etapas como eventos prontos', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [makeOpportunity({ prazo: '2027-01-10' })] }));

    const { eventos, arquivo_ics } = await call('salvar_na_agenda', {
      id: 1,
      etapas: [{ titulo: 'Pedir a carta de recomendação', data: '2027-01-02' }],
    });

    assert.deepEqual(
      eventos.map((event: { titulo: string; data: string }) => [event.titulo, event.data]),
      [
        ['Pedir a carta de recomendação: Bolsa na Itália', '2027-01-02'],
        ['Último dia: Bolsa na Itália', '2027-01-10'],
      ],
    );
    const params = paramsOf(eventos[1].link_google_agenda);
    assert.equal(params.get('dates'), '20270110/20270111');
    assert.match(params.get('details') ?? '', new RegExp(LINK));
    assert.equal(arquivo_ics, `${API_ORIGIN}/oportunidades/1/agenda.ics`);
  });

  test('salvar_na_agenda serve de lembrete para uma encerrada, sem o prazo que passou', async (t) => {
    const closed = makeOpportunity({ situacao: 'encerrada', prazo: '2026-05-01' });
    const { call } = await connect(t, makeData({ opportunities: [closed] }));

    const reminder = { titulo: 'Ver se abriu', data: '2027-04-20' };
    const { eventos, arquivo_ics } = await call('salvar_na_agenda', { id: 1, etapas: [reminder] });

    assert.deepEqual(eventos.map((event: { data: string }) => event.data), ['2027-04-20']);
    assert.equal(arquivo_ics, null);
  });

  test('salvar_na_agenda recusa quando não há nada a marcar, data que passou e id inexistente', async (t) => {
    const closed = makeOpportunity({ situacao: 'encerrada', prazo: '2026-05-01' });
    const { client } = await connect(t, makeData({ opportunities: [closed] }));
    const result = (args: Record<string, unknown>) => client.callTool({ name: 'salvar_na_agenda', arguments: args });

    const refused = await Promise.all([
      result({ id: 1 }),
      result({ id: 1, etapas: [{ titulo: 'Ontem', data: '2026-12-24' }] }),
      result({ id: 1, etapas: [{ titulo: 'Dia que não existe', data: '2027-02-31' }] }),
      result({ id: 99 }),
    ]);

    assert.deepEqual(refused.map(({ isError }) => isError), [true, true, true, true]);
  });

  test('preparar_email usa só o contato da ficha e preserva acentos e quebras de linha', async (t) => {
    const { call } = await connect(t, makeData());

    const email = await call('preparar_email', { id: 1, assunto: 'Dúvida & inscrição', corpo: 'Olá!\nTenho uma dúvida.' });

    const gmail = paramsOf(email.link_gmail);
    assert.equal(email.destinatario, 'sinter@contato.ufsc.br');
    assert.deepEqual(
      [gmail.get('to'), gmail.get('su'), gmail.get('body')],
      ['sinter@contato.ufsc.br', 'Dúvida & inscrição', 'Olá!\nTenho uma dúvida.'],
    );
    assert.equal(
      email.link_outro_email,
      `mailto:sinter@contato.ufsc.br?subject=${encodeURIComponent('Dúvida & inscrição')}&body=${encodeURIComponent('Olá!\r\nTenho uma dúvida.')}`,
    );
  });

  test('preparar_email sem contato na ficha indica o link oficial', async (t) => {
    const { client } = await connect(t, makeData({ opportunities: [makeOpportunity({ contato: null })] }));

    const result = await client.callTool({ name: 'preparar_email', arguments: { id: 1, assunto: 'Oi', corpo: 'Oi' } });

    assert.equal(result.isError, true);
    assert.match(textOf(result), new RegExp(LINK));
  });

  test('acompanhar_prazos monta a agenda com os filtros e conta o que já está aberto', async (t) => {
    const france = makeOpportunity({ id: 3, paises: ['FR'] });
    const { call } = await connect(t, makeData({ opportunities: [makeOpportunity(), france] }));

    const agenda = await call('acompanhar_prazos', { pais: 'FR', com_bolsa: true });

    const address = `${API_ORIGIN}/oportunidades/agenda.ics?pais=FR&bolsa=sim`;
    assert.equal(agenda.endereco, address);
    assert.equal(paramsOf(agenda.link_google_agenda).get('cid'), address.replace('https:', 'webcal:'));
    assert.equal(agenda.abertas_agora, 1);
  });

  test('acompanhar_prazos usa a agenda pública do Google quando existe uma para o pedido', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [makeOpportunity()] }));
    const requests = [{}, { tipo: 'intercambio' }, { com_bolsa: true }, { selecao_ufsc: true }];

    const calendars = [];
    for (const request of requests) {
      const agenda = await call('acompanhar_prazos', request);
      assert.equal(agenda.google_funciona_no_celular, true);
      assert.equal(agenda.link_google_todos_os_prazos, undefined);
      calendars.push(atob(paramsOf(agenda.link_google_agenda).get('cid') ?? ''));
    }

    assert.equal(new Set(calendars).size, requests.length);
    assert.ok(calendars.every((id) => id.endsWith('@group.calendar.google.com')));
  });

  test('acompanhar_prazos sem agenda pública avisa do computador e oferece a de todos os prazos', async (t) => {
    const { call } = await connect(t, makeData({ opportunities: [makeOpportunity()] }));
    const everything = await call('acompanhar_prazos', {});

    for (const request of [{ pais: 'FR' }, { tipo: 'intercambio', com_bolsa: true }, { tipo: 'eventos_premios' }]) {
      const agenda = await call('acompanhar_prazos', request);
      assert.equal(agenda.google_funciona_no_celular, false);
      assert.match(paramsOf(agenda.link_google_agenda).get('cid') ?? '', /^webcal:/);
      assert.equal(agenda.link_google_todos_os_prazos, everything.link_google_agenda);
    }
  });

  test('ler_oportunidade traz a época em que o programa costuma abrir', async (t) => {
    const editions = ['2025-04-22', '2026-04-29'].map((abre_em, index) =>
      makeOpportunity({ id: index + 1, abre_em, publicada_em: abre_em, prazo: null, situacao: 'encerrada' }),
    );
    const { call } = await connect(t, makeData({ opportunities: editions }));

    const { oportunidades } = await call('ler_oportunidade', { ids: [2] });

    assert.deepEqual(oportunidades[0].costuma_abrir, ['fim de abril']);
  });
});
