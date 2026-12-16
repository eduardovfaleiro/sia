import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { reuseFor } from '../../../src/modules/oportunidades/oportunidades.snapshot.ts';

function fakeClock(start = 0) {
  let current = start;
  return { now: () => current, advance: (ms: number) => (current += ms) };
}

function countingLoader() {
  let calls = 0;
  return {
    load: async () => ++calls,
    calls: () => calls,
  };
}

describe('reuseFor', () => {
  test('carrega só no primeiro pedido e reaproveita dentro do prazo', async () => {
    const clock = fakeClock();
    const loader = countingLoader();
    const get = reuseFor(loader.load, 1_000, clock.now);

    assert.equal(loader.calls(), 0);
    assert.equal(await get(), 1);
    clock.advance(999);
    assert.equal(await get(), 1);
    assert.equal(loader.calls(), 1);
  });

  test('carrega de novo quando a cópia passa do prazo', async () => {
    const clock = fakeClock();
    const loader = countingLoader();
    const get = reuseFor(loader.load, 1_000, clock.now);

    await get();
    clock.advance(1_000);

    assert.equal(await get(), 2);
  });

  test('pedidos simultâneos esperam a mesma carga', async () => {
    const loader = countingLoader();
    const get = reuseFor(loader.load, 1_000, fakeClock().now);

    const results = await Promise.all([get(), get(), get()]);

    assert.deepEqual(results, [1, 1, 1]);
    assert.equal(loader.calls(), 1);
  });

  test('não guarda uma carga que falhou', async () => {
    let attempts = 0;
    const get = reuseFor(
      async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('banco fora do ar');
        return 'dados';
      },
      1_000,
      fakeClock().now,
    );

    await assert.rejects(get(), /banco fora do ar/);
    assert.equal(await get(), 'dados');
  });
});
