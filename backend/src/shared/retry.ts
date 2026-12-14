import timers from 'node:timers/promises';

export type RetryAttempt = { attempt: number; attempts: number; error: unknown; delayMs: number };

export type RetryOptions = {
  attempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  shouldRetry: (error: unknown) => boolean;
  delayHintMs?: (error: unknown) => number | undefined;
  onRetry?: (attempt: RetryAttempt) => void;
};

export async function retry<T>(operation: () => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= options.attempts || !options.shouldRetry(error)) throw error;
      const delayMs = nextDelay(attempt, error, options);
      options.onRetry?.({ attempt, attempts: options.attempts, error, delayMs });
      await timers.setTimeout(delayMs);
    }
  }
}

function nextDelay(attempt: number, error: unknown, { baseDelayMs, maxDelayMs, delayHintMs }: RetryOptions): number {
  const hint = delayHintMs?.(error);
  if (hint !== undefined) return Math.min(hint, maxDelayMs);

  const exponential = baseDelayMs * 2 ** (attempt - 1);
  const withJitter = exponential * (0.5 + Math.random() * 0.5);
  return Math.min(Math.round(withJitter), maxDelayMs);
}
