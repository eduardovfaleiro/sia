import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, test, type TestContext } from 'node:test';
import { aiConfigFromEnv, createAiClient, type AiConfig } from '../../src/shared/ai-client.ts';
import { settleWithFakeClock } from '../support/fake-clock.ts';

const config: AiConfig = { baseUrl: 'https://ia.exemplo/v1', apiKey: 'sk-segredo', model: 'modelo-barato' };
const messages = [{ role: 'user' as const, content: 'Responda em json' }];

function completion(content: unknown, extra: Record<string, unknown> = {}, finishReason = 'stop') {
  return Response.json({
    choices: [{ message: { content }, finish_reason: finishReason }],
    usage: { prompt_tokens: 100, completion_tokens: 20 },
    ...extra,
  });
}

function mockFetch(t: TestContext, ...responses: (Response | Error)[]) {
  return t.mock.method(globalThis, 'fetch', async () => {
    const next = responses.shift();
    if (!next) throw new Error('pedido inesperado');
    if (next instanceof Error) throw next;
    return next;
  });
}

function complete(t: TestContext, changes: Partial<AiConfig> = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'warn', () => {});
  return settleWithFakeClock(t, createAiClient({ ...config, ...changes }).complete(messages));
}

async function failure(promise: Promise<unknown>): Promise<Error> {
  return promise.then(
    () => assert.fail('deveria falhar'),
    (error: Error) => error,
  );
}

describe('createAiClient', () => {
  test('manda o pedido no formato chat completions', async (t) => {
    const fetch = mockFetch(t, completion('{"a":1}'));
    const answer = await complete(t, { baseUrl: 'https://ia.exemplo/v1/' });

    assert.deepEqual(answer, { text: '{"a":1}', usage: { inputTokens: 100, outputTokens: 20, cachedInputTokens: 0 } });
    const [url, init] = fetch.mock.calls[0]!.arguments as unknown as [string, RequestInit];
    assert.equal(url, 'https://ia.exemplo/v1/chat/completions');
    assert.equal(init.method, 'POST');
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer sk-segredo');
    const body = JSON.parse(init.body as string);
    assert.equal(body.model, 'modelo-barato');
    assert.deepEqual(body.messages, messages);
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.equal(body.temperature, 0);
    assert.ok(body.max_tokens > 0);
    assert.ok(init.signal);
  });

  test('põe as imagens na primeira mensagem do usuário', async (t) => {
    const fetch = mockFetch(t, completion('{}'));
    const conversation = [
      { role: 'system' as const, content: 'Regras' },
      { role: 'user' as const, content: 'Leia' },
      { role: 'assistant' as const, content: 'x' },
      { role: 'user' as const, content: 'Corrija' },
    ];
    await createAiClient(config).complete(conversation, ['data:image/png;base64,YQ==', 'data:image/png;base64,Yg==']);
    const init = fetch.mock.calls[0]!.arguments[1] as RequestInit;
    assert.deepEqual(JSON.parse(init.body as string).messages, [
      conversation[0],
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Leia' },
          { type: 'image_url', image_url: { url: 'data:image/png;base64,YQ==' } },
          { type: 'image_url', image_url: { url: 'data:image/png;base64,Yg==' } },
        ],
      },
      conversation[2],
      conversation[3],
    ]);
  });

  test('soma o corpo extra do fornecedor ao pedido', async (t) => {
    const fetch = mockFetch(t, completion('{}'));
    await complete(t, { extraBody: { thinking: { type: 'disabled' } } });
    const init = fetch.mock.calls[0]!.arguments[1] as RequestInit;
    assert.deepEqual(JSON.parse(init.body as string).thinking, { type: 'disabled' });
  });

  test('tira do pedido os campos que o corpo extra define como nulos', async (t) => {
    const fetch = mockFetch(t, completion('{}'));
    await complete(t, { extraBody: { temperature: null, response_format: null } });
    const init = fetch.mock.calls[0]!.arguments[1] as RequestInit;
    assert.deepEqual(Object.keys(JSON.parse(init.body as string)).sort(), ['max_tokens', 'messages', 'model']);
  });

  test('conta à parte os tokens de entrada em cache, nos dois formatos', async (t) => {
    const usage = { prompt_tokens: 100, completion_tokens: 20 };
    mockFetch(
      t,
      completion('{}', { usage: { ...usage, prompt_cache_hit_tokens: 80 } }),
      completion('{}', { usage: { ...usage, prompt_tokens_details: { cached_tokens: 60 } } }),
    );
    assert.equal((await complete(t)).usage.cachedInputTokens, 80);
    assert.equal((await createAiClient(config).complete(messages)).usage.cachedInputTokens, 60);
  });

  test('repete falha de rede, 429 e 5xx', async (t) => {
    const fetch = mockFetch(
      t,
      new TypeError('fetch failed'),
      new Response('', { status: 429, headers: { 'Retry-After': '2' } }),
      completion('{}'),
    );
    assert.equal((await complete(t)).text, '{}');
    assert.equal(fetch.mock.callCount(), 3);
  });

  test('não repete 4xx e não mostra a chave nem o corpo do erro', async (t) => {
    const fetch = mockFetch(t, new Response('chave sk-segredo recusada', { status: 401 }));
    const error = await failure(complete(t));
    assert.equal(fetch.mock.callCount(), 1);
    assert.match(error.message, /401/);
    assert.doesNotMatch(error.message, /sk-segredo/);
  });

  test('recusa chave com quebra de linha sem repeti-la na mensagem', () => {
    assert.throws(
      () => createAiClient({ ...config, apiKey: 'sk-se\ngredo' }),
      (error: Error) => !error.message.includes('gredo'),
    );
  });

  test('repete a resposta só com espaços e soma os tokens gastos', async (t) => {
    const fetch = mockFetch(t, completion('  \n '), completion('{}'));
    const answer = await complete(t);
    assert.equal(fetch.mock.callCount(), 2);
    assert.equal(answer.usage.inputTokens, 200);
  });

  test('diz que a resposta veio vazia quando as tentativas acabam', async (t) => {
    mockFetch(t, completion(''), completion(' '), completion(null));
    assert.match((await failure(complete(t))).message, /vazia/);
  });

  test('não repete resposta cortada', async (t) => {
    const fetch = mockFetch(t, completion('{"a":', {}, 'length'));
    assert.match((await failure(complete(t))).message, /cortada/);
    assert.equal(fetch.mock.callCount(), 1);
  });

  test('recusa resposta fora do formato', async (t) => {
    mockFetch(t, Response.json({ erro: 'x' }), new Response('<html>'));
    assert.match((await failure(complete(t))).message, /formato/);
    assert.match((await failure(createAiClient(config).complete(messages))).message, /formato/);
  });
});

describe('aiConfigFromEnv', () => {
  const names = ['AI_BASE_URL', 'AI_API_KEY', 'AI_MODEL', 'AI_EXTRA_BODY'];
  const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));

  beforeEach(() => {
    Object.assign(process.env, { AI_BASE_URL: config.baseUrl, AI_API_KEY: config.apiKey, AI_MODEL: config.model });
    delete process.env.AI_EXTRA_BODY;
  });

  afterEach(() => {
    for (const name of names) {
      if (original[name] === undefined) delete process.env[name];
      else process.env[name] = original[name];
    }
  });

  test('lê as variáveis, com o corpo extra opcional', () => {
    assert.deepEqual(aiConfigFromEnv(), { ...config, extraBody: {} });
    process.env.AI_EXTRA_BODY = '{"thinking":{"type":"disabled"}}';
    assert.deepEqual(aiConfigFromEnv().extraBody, { thinking: { type: 'disabled' } });
  });

  test('não tem valor padrão', () => {
    for (const name of ['AI_BASE_URL', 'AI_API_KEY', 'AI_MODEL']) {
      const value = process.env[name];
      delete process.env[name];
      assert.throws(() => aiConfigFromEnv(), new RegExp(name));
      process.env[name] = value;
    }
  });

  test('recusa corpo extra que não é um objeto JSON ou troca model e messages', () => {
    for (const value of ['{', '[1]', '"a"', 'null', '{"model":"outro"}', '{"messages":[]}']) {
      process.env.AI_EXTRA_BODY = value;
      assert.throws(() => aiConfigFromEnv(), /AI_EXTRA_BODY/, value);
    }
  });
});
