import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseDetails } from '../../../src/modules/oportunidades/oportunidades.details.ts';

const valid = {
  wpId: 7840,
  countries: ['IT', 'BR'],
  deadline: '2027-04-30',
  scholarship: 'sim',
  audience: ['graduacao', 'pos_graduacao'],
};

describe('parseDetails', () => {
  test('aceita uma ficha válida e ordena os países', () => {
    assert.deepEqual(parseDetails(valid), { ...valid, countries: ['BR', 'IT'] });
  });

  test('aceita ficha sem prazo e com listas vazias', () => {
    const details = { ...valid, countries: [], deadline: null, scholarship: 'nao_informado', audience: [] };
    assert.deepEqual(parseDetails(details), details);
  });

  test('rejeita país que não é código ISO', () => {
    assert.throws(() => parseDetails({ ...valid, countries: ['Itália'] }), /post 7840.*"Itália"/);
  });

  test('rejeita país repetido', () => {
    assert.throws(() => parseDetails({ ...valid, countries: ['IT', 'IT'] }), /post 7840.*repetid/);
  });

  test('rejeita prazo que não existe no calendário', () => {
    assert.throws(() => parseDetails({ ...valid, deadline: '2026-02-30' }), /post 7840.*"2026-02-30"/);
  });

  test('rejeita bolsa fora da lista', () => {
    assert.throws(() => parseDetails({ ...valid, scholarship: 'talvez' }), /post 7840.*"talvez"/);
  });

  test('rejeita público fora da lista ou repetido', () => {
    assert.throws(() => parseDetails({ ...valid, audience: ['alunos'] }), /post 7840.*"alunos"/);
    assert.throws(() => parseDetails({ ...valid, audience: ['graduacao', 'graduacao'] }), /post 7840.*repetid/);
  });

  test('rejeita ficha sem id de post', () => {
    assert.throws(() => parseDetails({ ...valid, wpId: 'abc' }), /id do post/);
  });
});
