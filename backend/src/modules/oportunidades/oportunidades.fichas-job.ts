import { addUsage, type AiClient, type AiUsage } from '../../shared/ai-client.ts';
import { db } from '../../shared/db.ts';
import { ExternalHttpError } from '../../shared/external-http.ts';
import { extractFicha, FICHA_VERSION, InvalidFichaError, type ExtractionInput } from './oportunidades.extraction.ts';
import {
  countPendingFichas,
  findLinkablePublications,
  findPendingFichas,
  findPublications,
  saveFicha,
  savePrincipals,
  type PendingFicha,
} from './oportunidades.fichas-store.ts';
import { linkPublications } from './oportunidades.linking.ts';

const ACCOUNT_ERROR_STATUSES = [401, 402, 403];
const MAX_DATABASE_INTEGER = 2_147_483_647;

export type ExtractionRun = { client: AiClient; model: string; limit: number; concurrency: number; ids?: number[] };
export type ExtractionSummary = { saved: number; failed: number; pending: number; usage: AiUsage };

export function toExtractionInput({ title, link, publishedAt, text, documents }: PendingFicha): ExtractionInput {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(publishedAt);
  return { title, link, publishedAt: day, text, documents };
}

export function parseFichaIds(value: string): number[] {
  const ids = value.split(',').map((item) => {
    const id = /^\s*\d+\s*$/.test(item) ? Number(item) : 0;
    if (id < 1 || id > MAX_DATABASE_INTEGER) {
      throw new Error(`FICHAS_IDS deve ter ids separados por vírgula, e não "${value}"`);
    }
    return id;
  });
  return [...new Set(ids)];
}

async function findChosenPublications(ids: number[]): Promise<PendingFicha[]> {
  const publications = await findPublications(ids);
  const found = new Set(publications.map((publication) => publication.id));
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length > 0) throw new Error(`FICHAS_IDS: não há publicação com id ${missing.join(', ')}`);
  return publications;
}

export async function relinkPublications(): Promise<void> {
  const principals = linkPublications(await findLinkablePublications());
  await db.transaction((tx) => savePrincipals(tx, principals));
}

export async function runExtraction({ client, model, limit, concurrency, ids }: ExtractionRun): Promise<ExtractionSummary> {
  const queue = ids ? await findChosenPublications(ids) : await findPendingFichas(FICHA_VERSION, limit);
  const usage: AiUsage = { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
  let saved = 0;
  let failed = 0;
  let accountError: ExternalHttpError | undefined;

  const extractAndSave = async (publication: PendingFicha) => {
    const extraction = await extractFicha(client, toExtractionInput(publication));
    addUsage(usage, extraction.usage);
    const { id, rawHash, sourcesHash } = publication;
    await saveFicha(id, extraction.ficha, { model, version: FICHA_VERSION, rawHash, sourcesHash });
    const { publicationKind, kind, audience } = extraction.ficha;
    console.log(`Ficha da publicação ${id}: ${publicationKind}, ${kind ?? 'sem tipo'}, público: ${audience.join(', ') || 'não informado'}`);
  };

  const worker = async () => {
    for (let next = queue.shift(); next && !accountError; next = queue.shift()) {
      try {
        await extractAndSave(next);
        saved++;
      } catch (error) {
        if (isAccountError(error)) {
          accountError = error;
          return;
        }
        if (error instanceof InvalidFichaError) addUsage(usage, error.usage);
        failed++;
        console.warn(`Ficha da publicação ${next.id} não foi extraída: ${error instanceof Error ? error.message : error}`);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  await relinkPublications();

  if (accountError) throw accountError;
  return { saved, failed, pending: await countPendingFichas(FICHA_VERSION), usage };
}

function isAccountError(error: unknown): error is ExternalHttpError {
  return error instanceof ExternalHttpError && ACCOUNT_ERROR_STATUSES.includes(error.status);
}
