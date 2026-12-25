import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseConveniosPage } from '../../../src/modules/universidades/universidades.transform.ts';
import { anchor, makePage, makeTable, mapsAnchor, type FakeConvenio } from './universidades.fixtures.ts';

const parseOne = (overrides: FakeConvenio = {}) => {
  const [convenio] = parseConveniosPage(makePage({ 'Austrália': [makeTable(overrides)] }), 'oceania');
  assert.ok(convenio);
  return convenio;
};

describe('parseConveniosPage', () => {
  test('converte um bloco em Convenio, sem o coordenador', () => {
    assert.deepEqual(parseOne(), {
      institution: 'Universidade de Exemplo',
      country: 'AU',
      continent: 'oceania',
      area: 'Todas as áreas do conhecimento em comum',
      website: 'https://www.exemplo.edu/',
      startsAt: '2018-09-14',
      endsAt: '2028-09-14',
      notes: 'PORTARIA No 1/2022/SINTER',
      acceptsExchange: true,
      location: 'https://maps.google.com/maps?daddr=-27.961750,153.382660',
    });
  });

  test('atribui a cada convênio o país do título que o antecede', () => {
    const page = makePage({
      'França': [makeTable({ 'Instituicão': 'A' }), makeTable({ 'Instituicão': 'B' })],
      'Alemanha': [makeTable({ 'Instituicão': 'C' })],
    });

    const convenios = parseConveniosPage(page, 'europa');

    assert.deepEqual(convenios.map((c) => [c.institution, c.country]), [['A', 'FR'], ['B', 'FR'], ['C', 'DE']]);
  });

  test('mantém todos os convênios da mesma instituição', () => {
    const page = makePage({ 'França': [makeTable({ 'Área': 'Engenharia Civil' }), makeTable({ 'Área': 'Química' })] });

    assert.deepEqual(parseConveniosPage(page, 'europa').map((c) => c.area), ['Engenharia Civil', 'Química']);
  });

  test('lê "Não" como indisponível para intercâmbio', () => {
    assert.equal(parseOne({ 'Disponibilidade para Intercâmbio': 'Não' }).acceptsExchange, false);
  });

  test('devolve nulo nos campos ausentes ou vazios', () => {
    const convenio = parseOne({ 'Área': undefined, 'Site': undefined, 'Observações': ' ', 'Localização': undefined });

    assert.deepEqual(
      [convenio.area, convenio.website, convenio.notes, convenio.location],
      [null, null, null, null],
    );
  });

  test('descarta um site inválido', () => {
    assert.equal(parseOne({ 'Site': anchor('http://.') }).website, null);
    assert.equal(parseOne({ 'Site': 'não informado' }).website, null);
  });

  test('aceita a localização com coordenadas negativas', () => {
    assert.equal(
      parseOne({ 'Localização': mapsAnchor('-1.5,-48.4') }).location,
      'https://maps.google.com/maps?daddr=-1.5,-48.4',
    );
  });

  test('devolve nulo em datas inválidas', () => {
    const convenio = parseOne({ 'Início': '31/02/2020', 'Término': 'indeterminado' });

    assert.deepEqual([convenio.startsAt, convenio.endsAt], [null, null]);
  });

  test('preserva as quebras de linha das observações, sem linhas em branco repetidas', () => {
    const notes = 'Até 5 estudantes por ano.\r\n\r\n\r\n\r\nPORTARIA No 2  \r\n\r\n';

    assert.equal(parseOne({ 'Observações': notes }).notes, 'Até 5 estudantes por ano.\n\nPORTARIA No 2');
  });

  test('decodifica entidades HTML', () => {
    assert.equal(parseOne({ 'Instituicão': 'Ing &amp; Tec &#8211; UTEC' }).institution, 'Ing & Tec – UTEC');
  });

  test('falha quando o país é desconhecido', () => {
    assert.throws(
      () => parseConveniosPage(makePage({ 'Atlântida': [makeTable()] }), 'europa'),
      /País desconhecido.*Atlântida/,
    );
  });

  test('falha quando a página não tem nenhum convênio', () => {
    assert.throws(() => parseConveniosPage(makePage({}), 'africa'), /Nenhum convênio.*africa/);
    assert.throws(() => parseConveniosPage('<html></html>', 'africa'), /Nenhum convênio.*africa/);
  });

  test('falha quando um bloco não tem instituição', () => {
    assert.throws(() => parseOne({ 'Instituicão': undefined }), /sem instituição/);
  });

  test('falha quando a disponibilidade não é "Sim" nem "Não"', () => {
    assert.throws(() => parseOne({ 'Disponibilidade para Intercâmbio': 'Talvez' }), /Disponibilidade.*Talvez/);
    assert.throws(() => parseOne({ 'Disponibilidade para Intercâmbio': undefined }), /Disponibilidade/);
  });
});

describe('nomes de países', () => {
  const codeOf = (name: string) => parseConveniosPage(makePage({ [name]: [makeTable()] }), 'europa')[0]?.country;

  test('reconhece qualquer país pelo nome em português', () => {
    assert.equal(codeOf('Coreia do Sul'), 'KR');
    assert.equal(codeOf('Marrocos'), 'MA');
    assert.equal(codeOf('Alemanha'), 'DE');
    assert.equal(codeOf('Reino Unido'), 'GB');
    assert.equal(codeOf('Rússia'), 'RU');
  });

  test('reconhece os nomes que só o site usa', () => {
    assert.deepEqual(
      ['Holanda', 'República Tcheca', 'India', 'República Democrática do Congo'].map(codeOf),
      ['NL', 'CZ', 'IN', 'CD'],
    );
  });
});
