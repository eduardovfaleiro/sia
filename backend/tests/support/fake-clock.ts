import type { TestContext } from 'node:test';

export const flush = () => new Promise((resolve) => setImmediate(resolve));

export async function settleWithFakeClock<T>(t: TestContext, promise: Promise<T>): Promise<T> {
  let settled = false;
  promise.then(
    () => (settled = true),
    () => (settled = true),
  );
  while (!settled) {
    await flush();
    t.mock.timers.tick(60_000);
  }
  return promise;
}
