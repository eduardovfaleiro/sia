import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  MAX_PREVIOUS_EDITIONS,
  pickPreviousEditions,
} from '../../../src/modules/oportunidades/oportunidades.editions.ts';

const edition = (id: number, publishedAt: string, deadline: string | null = null) => ({ id, publishedAt, deadline });

function previousIds(current: ReturnType<typeof edition>, ...candidates: ReturnType<typeof edition>[]) {
  return pickPreviousEditions(current, [current, ...candidates]).map(({ id }) => id);
}

describe('pickPreviousEditions', () => {
  test('página fixa antiga, com o prazo atualizado, vem depois das edições já encerradas', () => {
    const page = edition(1, '2022-02-11', '2026-11-15');
    const lastYear = edition(2, '2025-02-03', '2025-11-15');

    assert.deepEqual(previousIds(page, lastYear), [2]);
    assert.deepEqual(previousIds(lastYear, page), []);
  });

  test('sem prazo, vale a data de publicação', () => {
    assert.deepEqual(
      previousIds(edition(1, '2026-01-30'), edition(2, '2025-02-02'), edition(3, '2026-03-01'), edition(4, '2024-02-01', '2024-03-01')),
      [2, 4],
    );
  });

  test('traz só as mais recentes', () => {
    const older = Array.from({ length: MAX_PREVIOUS_EDITIONS + 2 }, (_, index) => edition(index + 2, `20${10 + index}-01-01`));

    assert.deepEqual(
      previousIds(edition(1, '2026-01-01'), ...older),
      older.toReversed().slice(0, MAX_PREVIOUS_EDITIONS).map(({ id }) => id),
    );
  });
});
