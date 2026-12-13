export function runPeriodically(
  task: () => Promise<unknown>,
  intervalMs: number,
  onError: (error: unknown) => void,
): () => Promise<void> {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: Promise<void> = Promise.resolve();

  const run = () => {
    current = (async () => {
      try {
        await task();
      } catch (error) {
        onError(error);
      }
      if (!stopped) timer = setTimeout(run, intervalMs);
    })();
  };

  run();

  return async () => {
    stopped = true;
    clearTimeout(timer);
    await current;
  };
}
