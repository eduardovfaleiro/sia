import type { TestContext } from 'node:test';
import { runIngestion } from '../../../src/modules/oportunidades/oportunidades.ingestion.ts';
import { mockWordPress } from './oportunidades.fixtures.ts';

export async function ingestWith(t: TestContext, wordPress: Parameters<typeof mockWordPress>[1]) {
  const fetchMock = mockWordPress(t, wordPress);
  try {
    await runIngestion();
  } finally {
    fetchMock.mock.restore();
  }
}
