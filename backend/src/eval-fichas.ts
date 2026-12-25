import { readFileSync } from 'node:fs';
import {
  extractFicha,
  FICHA_VERSION,
  InvalidFichaError,
  ResultPostError,
} from './modules/oportunidades/oportunidades.extraction.ts';
import type { Ficha } from './modules/oportunidades/oportunidades.ficha.ts';
import { addUsage, aiConfigFromEnv, createAiClient, type AiClient, type AiUsage } from './shared/ai-client.ts';
import { requiredPositiveNumber } from './shared/env.ts';

const CONCURRENCY = 3;
const GABARITO = new URL('../evals/oportunidades/gabarito-v2.json', import.meta.url);
const SITES: Record<string, string> = {
  sinter: 'https://sinter.ufsc.br',
  oi: 'https://oportunidadesinternacionais.ufsc.br',
};
const COMPARED_FIELDS = [
  'publicationKind',
  'kind',
  'program',
  'ufscSelection',
  'opensAt',
  'deadline',
  'countries',
  'scholarship',
  'audience',
  'languages',
  'online',
  'vacancies',
  'contact',
  'applyUrl',
] as const;

type ComparedField = (typeof COMPARED_FIELDS)[number];

type GabaritoCase = {
  source: string;
  wpId: number;
  title: string;
  publishedAt: string;
  sourceText: string;
  expected: Ficha;
  doubt?: string;
};

export type Divergence = { field: ComparedField; expected: unknown; actual: unknown };
export type Prices = { input: number; output: number; cachedInput?: number };

export type CaseResult = { wpId: number; title: string; doubt: string | null } & (
  | { status: 'evaluated'; divergences: Divergence[] }
  | { status: 'invalid'; reason: string }
  | { status: 'failed'; reason: string }
  | { status: 'not_sent' }
);

export function compareFichas(expected: Ficha, actual: Ficha): Divergence[] {
  return COMPARED_FIELDS.filter(
    (field) => JSON.stringify(comparable(field, expected)) !== JSON.stringify(comparable(field, actual)),
  ).map((field) => ({ field, expected: expected[field], actual: actual[field] }));
}

export function summarize(results: CaseResult[]): { scored: number; hits: Record<ComparedField, number> } {
  const scored = results.filter(({ status }) => status === 'evaluated' || status === 'invalid');
  const hits = Object.fromEntries(
    COMPARED_FIELDS.map((field) => [
      field,
      scored.filter(
        (result) => result.status === 'evaluated' && !result.divergences.some((divergence) => divergence.field === field),
      ).length,
    ]),
  ) as Record<ComparedField, number>;
  return { scored: scored.length, hits };
}

export function estimateCost(usage: AiUsage, { input, output, cachedInput = input }: Prices): number {
  const freshTokens = usage.inputTokens - usage.cachedInputTokens;
  return (freshTokens * input + usage.cachedInputTokens * cachedInput + usage.outputTokens * output) / 1_000_000;
}

function comparable(field: ComparedField, ficha: Ficha): unknown {
  const value = ficha[field];
  if (Array.isArray(value)) return value.toSorted();
  if (field === 'contact' && typeof value === 'string') return value.toLowerCase();
  if (field === 'applyUrl' && typeof value === 'string') {
    return value.replace(/;jsessionid=[^?#]*/i, '').replace(/\/+$/, '');
  }
  return value;
}

async function evaluateCase(client: AiClient, item: GabaritoCase, usage: AiUsage): Promise<CaseResult> {
  const base = { wpId: item.wpId, title: item.title, doubt: item.doubt ?? null };
  if (item.expected.publicationKind === 'resultado') return { ...base, status: 'not_sent' };
  try {
    const extraction = await extractFicha(client, {
      title: item.title,
      link: `${SITES[item.source]}/?p=${item.wpId}`,
      publishedAt: item.publishedAt,
      text: item.sourceText.slice(item.title.length).trimStart(),
      documents: [],
    });
    addUsage(usage, extraction.usage);
    return { ...base, status: 'evaluated', divergences: compareFichas(item.expected, extraction.ficha) };
  } catch (error) {
    if (error instanceof ResultPostError) return { ...base, status: 'not_sent' };
    if (error instanceof InvalidFichaError) {
      addUsage(usage, error.usage);
      return { ...base, status: 'invalid', reason: error.message };
    }
    return { ...base, status: 'failed', reason: error instanceof Error ? error.message : String(error) };
  }
}

async function mapConcurrently<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

function readPrices(): Prices | undefined {
  if (!process.env.AI_PRICE_INPUT || !process.env.AI_PRICE_OUTPUT) return undefined;
  return {
    input: requiredPositiveNumber('AI_PRICE_INPUT'),
    output: requiredPositiveNumber('AI_PRICE_OUTPUT'),
    cachedInput: process.env.AI_PRICE_CACHED_INPUT ? requiredPositiveNumber('AI_PRICE_CACHED_INPUT') : undefined,
  };
}

function printReport(results: CaseResult[], usage: AiUsage, prices: Prices | undefined): void {
  const { scored, hits } = summarize(results);
  const count = (status: CaseResult['status']) => results.filter((result) => result.status === status).length;
  console.log(
    `\n${results.length} casos: ${scored} na nota (${count('invalid')} com ficha inválida), ${count('not_sent')} não enviados, ${count('failed')} com falha`,
  );

  if (scored > 0) {
    console.log('\nAcerto por campo:');
    for (const field of COMPARED_FIELDS) {
      const percentage = Math.round((hits[field] / scored) * 100);
      console.log(`  ${field.padEnd(16)} ${hits[field]}/${scored} (${percentage}%)`);
    }
  }

  console.log('\nDivergências e problemas:');
  for (const result of results) {
    const label = `${result.wpId}${result.doubt ? ' [dúvida no gabarito]' : ''} ${result.title}`;
    if (result.status === 'invalid') console.log(`- ${label}\n    ficha inválida: ${result.reason}`);
    if (result.status === 'failed') console.log(`- ${label}\n    falha: ${result.reason}`);
    if (result.status === 'not_sent') console.log(`- ${label}\n    não enviado (resultado)`);
    if (result.status === 'evaluated' && result.divergences.length > 0) {
      console.log(`- ${label}`);
      for (const { field, expected, actual } of result.divergences) {
        console.log(`    ${field}: esperado ${JSON.stringify(expected)}, veio ${JSON.stringify(actual)}`);
      }
    }
  }

  console.log(
    `\nTokens: ${usage.inputTokens} de entrada (${usage.cachedInputTokens} em cache), ${usage.outputTokens} de saída`,
  );
  if (prices) console.log(`Custo estimado: US$ ${estimateCost(usage, prices).toFixed(4)}`);
}

async function main(): Promise<void> {
  const config = aiConfigFromEnv();
  const prices = readPrices();
  const client = createAiClient(config);
  const cases = JSON.parse(readFileSync(GABARITO, 'utf8')) as GabaritoCase[];
  const usage: AiUsage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };

  console.log(`Modelo ${config.model}, ficha ${FICHA_VERSION}, corpo extra ${JSON.stringify(config.extraBody)}`);
  const results = await mapConcurrently(cases, CONCURRENCY, (item) => evaluateCase(client, item, usage));
  printReport(results, usage, prices);
  if (results.some((result) => result.status === 'failed')) process.exitCode = 1;
}

if (import.meta.main) await main();
