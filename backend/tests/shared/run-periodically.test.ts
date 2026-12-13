import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { runPeriodically } from '../../src/shared/run-periodically.ts';

const HOUR = 60 * 60 * 1000;

const flush = () => new Promise((resolve) => setImmediate(resolve));

function useFakeClock(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  return async (ms: number) => {
    t.mock.timers.tick(ms);
    await flush();
  };
}

describe('runPeriodically', () => {
  test('roda assim que começa e repete a cada intervalo', async (t) => {
    const advance = useFakeClock(t);
    let runs = 0;

    const stop = runPeriodically(async () => void runs++, HOUR, () => {});
    await flush();
    assert.equal(runs, 1);

    await advance(HOUR - 1);
    assert.equal(runs, 1);
    await advance(1);
    assert.equal(runs, 2);
    await advance(HOUR);
    assert.equal(runs, 3);

    await stop();
  });

  test('não começa uma execução antes de a anterior terminar', async (t) => {
    const advance = useFakeClock(t);
    let runs = 0;
    let finishFirstRun = () => {};

    const stop = runPeriodically(
      () => {
        runs++;
        return runs === 1 ? new Promise<void>((resolve) => (finishFirstRun = resolve)) : Promise.resolve();
      },
      HOUR,
      () => {},
    );
    await flush();

    await advance(3 * HOUR);
    assert.equal(runs, 1);

    finishFirstRun();
    await flush();
    await advance(HOUR);
    assert.equal(runs, 2);

    await stop();
  });

  test('uma execução que falha é reportada e não interrompe as próximas', async (t) => {
    const advance = useFakeClock(t);
    const errors: unknown[] = [];
    let runs = 0;

    const stop = runPeriodically(
      async () => {
        runs++;
        if (runs === 1) throw new Error('UFSC fora do ar');
      },
      HOUR,
      (error) => errors.push(error),
    );
    await flush();
    await advance(HOUR);

    assert.equal(runs, 2);
    assert.equal(errors.length, 1);
    assert.match(String(errors[0]), /UFSC fora do ar/);

    await stop();
  });

  test('parar espera a execução em andamento terminar e cancela as próximas', async (t) => {
    const advance = useFakeClock(t);
    let runs = 0;
    let finishRun = () => {};
    let stopped = false;

    const stop = runPeriodically(
      () => {
        runs++;
        return new Promise<void>((resolve) => (finishRun = resolve));
      },
      HOUR,
      () => {},
    );
    await flush();

    const stopping = stop().then(() => (stopped = true));
    await flush();
    assert.equal(stopped, false);

    finishRun();
    await stopping;
    await advance(10 * HOUR);
    assert.equal(runs, 1);
  });
});
