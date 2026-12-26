import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { estimateOpenings } from '../../../src/modules/oportunidades/oportunidades.openings.ts';

const TODAY = '2026-12-25';

const opened = (opensAt: string) => ({ opensAt, publishedAt: opensAt, deadline: null });
const estimate = (...days: string[]) => estimateOpenings(days.map(opened), TODAY);

describe('estimateOpenings', () => {
  test('acha as épocas que se repetem em anos diferentes', () => {
    assert.deepEqual(estimate('2025-04-22', '2025-09-25', '2026-04-29', '2026-09-22'), ['fim de abril', 'fim de setembro']);
  });

  test('datas espalhadas no mês viram só o mês; em meses vizinhos, o intervalo', () => {
    assert.deepEqual(estimate('2025-07-11', '2026-07-31'), ['julho']);
    assert.deepEqual(estimate('2025-03-28', '2026-04-08'), ['entre março e abril']);
  });

  test('uma edição só, ou duas do mesmo ano, não bastam', () => {
    assert.deepEqual(estimate('2026-04-29'), []);
    assert.deepEqual(estimate('2026-04-22', '2026-04-29'), []);
    assert.deepEqual(estimate('2025-12-28', '2026-01-05'), []);
  });

  test('reconhece a época que passa pela virada do ano', () => {
    assert.deepEqual(estimate('2024-12-28', '2026-01-05'), ['entre dezembro e janeiro']);
  });

  test('ignora edições de mais de 3 anos', () => {
    assert.deepEqual(estimate('2014-04-22', '2015-04-22', '2026-04-22'), []);
  });

  test('sem data de abertura, vale a publicação, menos a de página antiga com prazo novo', () => {
    const posted = (publishedAt: string, deadline: string) => ({ opensAt: null, publishedAt, deadline });

    assert.deepEqual(estimateOpenings([posted('2025-10-02', '2025-10-23'), posted('2026-10-05', '2026-10-25')], TODAY), [
      'início de outubro',
    ]);
    assert.deepEqual(estimateOpenings([posted('2024-02-11', '2026-11-15'), posted('2025-02-11', '2025-03-01')], TODAY), []);
  });
});
