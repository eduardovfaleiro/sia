import { z } from 'zod';
import { requiredEnv } from './env.ts';
import { ExternalHttpError, isTransientError } from './external-http.ts';
import { retry, type RetryAttempt } from './retry.ts';

const TIMEOUT_MS = 90_000;
const MAX_TOKENS = 8192;
const RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 2000;
const RETRY_MAX_DELAY_MS = 60_000;
const PROTECTED_BODY_KEYS = ['model', 'messages'];

export type AiConfig = { baseUrl: string; apiKey: string; model: string; extraBody?: Record<string, unknown> };
export type AiMessage = { role: 'system' | 'user' | 'assistant'; content: string };
export type AiUsage = { inputTokens: number; outputTokens: number; cachedInputTokens: number };
export type AiResponse = { text: string; usage: AiUsage };
export type AiClient = { complete: (messages: AiMessage[], images?: string[]) => Promise<AiResponse> };

class EmptyResponseError extends Error {
  constructor() {
    super('A IA devolveu uma resposta vazia');
    this.name = 'EmptyResponseError';
  }
}

const tokenCount = z.int().nonnegative();

const completionSchema = z.object({
  choices: z.tuple(
    [z.object({ message: z.object({ content: z.string().nullish() }), finish_reason: z.string().nullish() })],
    z.unknown(),
  ),
  usage: z.object({
    prompt_tokens: tokenCount,
    completion_tokens: tokenCount,
    prompt_cache_hit_tokens: tokenCount.nullish(),
    prompt_tokens_details: z.object({ cached_tokens: tokenCount.nullish() }).nullish(),
  }),
});

type Completion = z.infer<typeof completionSchema>;

export function aiConfigFromEnv(): AiConfig {
  return {
    baseUrl: requiredEnv('AI_BASE_URL'),
    apiKey: requiredEnv('AI_API_KEY'),
    model: requiredEnv('AI_MODEL'),
    extraBody: parseExtraBody(process.env.AI_EXTRA_BODY),
  };
}

export function createAiClient({ baseUrl, apiKey, model, extraBody = {} }: AiConfig): AiClient {
  const key = apiKey.trim();
  if (!/^[\x21-\x7e]+$/.test(key)) {
    throw new Error('A chave da IA (AI_API_KEY) tem espaços, quebras de linha ou caracteres inválidos');
  }
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

  return {
    async complete(messages, images = []) {
      const usage: AiUsage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
      const body = JSON.stringify({
        ...withoutNulls({
          response_format: { type: 'json_object' },
          temperature: 0,
          max_tokens: MAX_TOKENS,
          ...extraBody,
        }),
        model,
        messages: attachImages(messages, images),
      });

      const text = await retry(
        async () => {
          const completion = await requestCompletion(url, key, body);
          addUsage(usage, readUsage(completion));
          return readText(completion);
        },
        {
          attempts: RETRY_ATTEMPTS,
          baseDelayMs: RETRY_BASE_DELAY_MS,
          maxDelayMs: RETRY_MAX_DELAY_MS,
          shouldRetry: (error) => error instanceof EmptyResponseError || isTransientError(error),
          delayHintMs: (error) => (error instanceof ExternalHttpError ? error.retryAfterMs : undefined),
          onRetry: (attempt) => console.warn(describeRetry(attempt)),
        },
      );
      return { text, usage };
    },
  };
}

export function addUsage(total: AiUsage, usage: AiUsage): void {
  total.inputTokens += usage.inputTokens;
  total.outputTokens += usage.outputTokens;
  total.cachedInputTokens += usage.cachedInputTokens;
}

function attachImages(messages: AiMessage[], images: string[]) {
  if (images.length === 0) return messages;
  const target = messages.findIndex((message) => message.role === 'user');
  if (target < 0) throw new Error('Imagens só podem ser enviadas com uma mensagem do usuário');
  return messages.map((message, index) => {
    if (index !== target) return message;
    const parts = images.map((url) => ({ type: 'image_url', image_url: { url } }));
    return { role: message.role, content: [{ type: 'text', text: message.content }, ...parts] };
  });
}

function withoutNulls(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null));
}

async function requestCompletion(url: string, key: string, body: string): Promise<Completion> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new ExternalHttpError(response.status, url, response.headers.get('Retry-After'));
  }
  const parsed = completionSchema.safeParse(parseJsonOrUndefined(await response.text()));
  if (!parsed.success) throw new Error('A resposta da IA veio fora do formato chat completions');
  return parsed.data;
}

function parseJsonOrUndefined(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function readUsage({ usage }: Completion): AiUsage {
  return {
    inputTokens: usage.prompt_tokens,
    outputTokens: usage.completion_tokens,
    cachedInputTokens: usage.prompt_cache_hit_tokens ?? usage.prompt_tokens_details?.cached_tokens ?? 0,
  };
}

function readText({ choices: [choice] }: Completion): string {
  if (choice.finish_reason === 'length') {
    throw new Error(`A resposta da IA foi cortada no limite de ${MAX_TOKENS} tokens`);
  }
  const text = choice.message.content?.trim();
  if (!text) throw new EmptyResponseError();
  return text;
}

function parseExtraBody(value: string | undefined): Record<string, unknown> {
  if (!value) return {};
  const parsed = z.record(z.string(), z.unknown()).safeParse(parseJsonOrUndefined(value));
  if (!parsed.success) throw new Error('Variável de ambiente AI_EXTRA_BODY deve ser um objeto JSON válido');
  const forbidden = PROTECTED_BODY_KEYS.filter((key) => key in parsed.data);
  if (forbidden.length > 0) {
    throw new Error(`Variável de ambiente AI_EXTRA_BODY não pode definir ${forbidden.join(' nem ')}`);
  }
  return parsed.data;
}

function describeRetry({ attempt, attempts, error, delayMs }: RetryAttempt): string {
  const reason =
    error instanceof ExternalHttpError ? `HTTP ${error.status}` : error instanceof Error ? error.message : String(error);
  const seconds = (delayMs / 1000).toFixed(1).replace('.', ',');
  return `Tentativa ${attempt} de ${attempts} na IA falhou (${reason}); tentando de novo em ${seconds} s.`;
}
