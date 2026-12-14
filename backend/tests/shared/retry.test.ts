import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { retry, type RetryOptions } from '../../src/shared/retry.ts';
import { flush, settleWithFakeClock } from '../support/fake-clock.ts';

function failingTimes(failures: number, error: () => unknown = () => new Error('falha passageira')) {
  let calls = 0;
  const operation = async () => {
    calls++;
    if (calls <= failures) throw error();
    return 'ok';
  };
  return { operation, calls: () => calls };
}

const options = (overrides: Partial<RetryOptions> = {}): RetryOptions => ({
  attempts: 3,
  baseDelayMs: 1000,
  maxDelayMs: 30_000,
  shouldRetry: () => true,
  ...overrides,
});

describe('retry', () => {
  test('falha duas vezes e devolve o resultado da terceira tentativa', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { operation, calls } = failingTimes(2);

    assert.equal(await settleWithFakeClock(t, retry(operation, options())), 'ok');
    assert.equal(calls(), 3);
  });

  test('depois da última tentativa, lança o último erro', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let calls = 0;
    const operation = async () => {
      calls++;
      throw new Error(`falha ${calls}`);
    };

    await assert.rejects(settleWithFakeClock(t, retry(operation, options())), /falha 3/);
    assert.equal(calls, 3);
  });

  test('não tenta de novo um erro que shouldRetry rejeita', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { operation, calls } = failingTimes(1, () => new Error('permanente'));

    await assert.rejects(
      settleWithFakeClock(t, retry(operation, options({ shouldRetry: () => false }))),
      /permanente/,
    );
    assert.equal(calls(), 1);
  });

  test('espera cada vez mais entre as tentativas, com um sorteio entre metade e o total', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const delays: number[] = [];
    const onRetry = ({ delayMs }: { delayMs: number }) => void delays.push(delayMs);

    t.mock.method(Math, 'random', () => 0);
    await settleWithFakeClock(t, retry(failingTimes(2).operation, options({ onRetry })));
    t.mock.method(Math, 'random', () => 0.999_999);
    await settleWithFakeClock(t, retry(failingTimes(2).operation, options({ onRetry })));

    assert.deepEqual(delays, [500, 1000, 1000, 2000]);
  });

  test('não começa a próxima tentativa antes de a espera terminar', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    t.mock.method(Math, 'random', () => 0.999_999);
    const { operation, calls } = failingTimes(1);

    const result = retry(operation, options());
    await flush();
    t.mock.timers.tick(999);
    await flush();
    assert.equal(calls(), 1);

    t.mock.timers.tick(1);
    assert.equal(await result, 'ok');
    assert.equal(calls(), 2);
  });

  test('obedece a espera pedida pelo erro, limitada ao teto', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const delays: number[] = [];
    const hints = [5000, 120_000];
    const delayHintMs = () => hints.shift();

    await settleWithFakeClock(
      t,
      retry(failingTimes(2).operation, options({ delayHintMs, onRetry: ({ delayMs }) => void delays.push(delayMs) })),
    );

    assert.deepEqual(delays, [5000, 30_000]);
  });
});
