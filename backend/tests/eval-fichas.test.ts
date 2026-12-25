import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { compareFichas, estimateCost, summarize, type CaseResult } from '../src/eval-fichas.ts';
import type { Ficha } from '../src/modules/oportunidades/oportunidades.ficha.ts';

const ficha: Ficha = {
  publicationKind: 'abertura',
  kind: 'intercambio',
  program: null,
  ufscSelection: true,
  opensAt: null,
  deadline: '2026-05-15',
  deadlineEvidence: 'até 15 de maio',
  countries: ['CN', 'CZ'],
  scholarship: 'sim',
  audience: ['graduacao'],
  languages: [],
  online: false,
  summary: 'a',
  benefits: ['b'],
  eligibility: null,
  eligibleCourses: [],
  steps: [],
  vacancies: 5,
  contact: 'a@ufsc.br',
  applyUrl: 'https://caufsc.sistemas.ufsc.br/',
};

describe('compareFichas', () => {
  test('ignora texto livre, ordem de lista e variações de endereço e e-mail', () => {
    const actual: Ficha = {
      ...ficha,
      summary: 'outro',
      benefits: [],
      deadlineEvidence: '15/5',
      countries: ['CZ', 'CN'],
      contact: 'A@UFSC.br',
      applyUrl: 'https://caufsc.sistemas.ufsc.br/;jsessionid=1',
    };
    assert.deepEqual(compareFichas(ficha, actual), []);
  });

  test('aponta cada campo divergente', () => {
    const actual: Ficha = { ...ficha, deadline: '2026-05-16', countries: ['CN'], vacancies: null };
    assert.deepEqual(compareFichas(ficha, actual), [
      { field: 'deadline', expected: '2026-05-15', actual: '2026-05-16' },
      { field: 'countries', expected: ['CN', 'CZ'], actual: ['CN'] },
      { field: 'vacancies', expected: 5, actual: null },
    ]);
  });
});

describe('summarize', () => {
  test('conta inválida como erro em todos os campos e deixa fora o que não foi avaliado', () => {
    const base = { title: 't', doubt: null };
    const results: CaseResult[] = [
      { ...base, wpId: 1, status: 'evaluated', divergences: [] },
      { ...base, wpId: 2, status: 'evaluated', divergences: [{ field: 'deadline', expected: null, actual: '2026-01-01' }] },
      { ...base, wpId: 3, status: 'invalid', reason: 'x' },
      { ...base, wpId: 4, status: 'not_sent' },
      { ...base, wpId: 5, status: 'failed', reason: 'HTTP 401' },
    ];
    const { scored, hits } = summarize(results);
    assert.equal(scored, 3);
    assert.equal(hits.deadline, 1);
    assert.equal(hits.kind, 2);
  });
});

describe('estimateCost', () => {
  const usage = { inputTokens: 1_000_000, outputTokens: 500_000, cachedInputTokens: 400_000 };

  test('cobra a entrada em cache à parte', () => {
    assert.equal(estimateCost(usage, { input: 0.15, output: 0.6, cachedInput: 0.003 }).toFixed(4), '0.3912');
  });

  test('sem preço de cache, cobra a entrada toda igual', () => {
    assert.equal(estimateCost(usage, { input: 0.15, output: 0.6 }).toFixed(4), '0.4500');
  });
});
