import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { isResultPost } from './oportunidades.documents.ts';
import { buildExtractionMessages, FICHA_VERSION } from './oportunidades.extraction.ts';
import { parseFicha } from './oportunidades.ficha.ts';
import { relinkPublications, toExtractionInput } from './oportunidades.fichas-job.ts';
import { findPendingFichas, findPublications, saveFicha } from './oportunidades.fichas-store.ts';

const MAX_BATCH_CHARS = 60_000;
const RULES_FILE = 'regras.md';
const MANIFEST_FILE = 'manifesto.json';
const REFUSED_FILE = 'recusadas.json';
const ANSWER_FILE = /^resposta-.*\.json$/;

const manifestSchema = z.object({
  fichaVersion: z.string(),
  publications: z.array(z.object({ id: z.int(), rawHash: z.string(), sourcesHash: z.string() })),
});
const answersSchema = z.record(z.string(), z.unknown());

type Manifest = z.infer<typeof manifestSchema>;
type Publication = Awaited<ReturnType<typeof findPublications>>[number];

export type ExportSummary = { publications: number; batches: number; characters: number; truncated: number };
export type Refusal = { id: number | string | null; file?: string; reasons: string[] };
export type ImportSummary = { saved: number; alreadySaved: number; refused: Refusal[]; unanswered: number };

export async function exportFichas(
  directory: string,
  { limit, batch }: { limit: number; batch: number },
): Promise<ExportSummary> {
  await mkdir(directory, { recursive: true });
  if ((await readdir(directory)).length > 0) throw new Error(`A pasta ${directory} não está vazia`);

  const publications = await findPendingFichas(FICHA_VERSION, limit);
  const extractions = publications.map((publication) => ({
    id: publication.id,
    ...buildExtractionMessages(toExtractionInput(publication)),
  }));
  const batches = splitInBatches(
    extractions.map(({ id, messages }) => `### ID ${id}\n${messages[1]!.content}\n`),
    batch,
  );
  const manifest: Manifest = {
    fichaVersion: FICHA_VERSION,
    publications: publications.map(({ id, rawHash, sourcesHash }) => ({ id, rawHash, sourcesHash })),
  };

  if (extractions.length > 0) await writeFile(join(directory, RULES_FILE), extractions[0]!.messages[0]!.content);
  for (const [index, content] of batches.entries()) {
    await writeFile(join(directory, `lote-${String(index + 1).padStart(3, '0')}.md`), content);
  }
  await writeFile(join(directory, MANIFEST_FILE), JSON.stringify(manifest, null, 2));

  return {
    publications: publications.length,
    batches: batches.length,
    characters: batches.reduce((total, content) => total + content.length, 0),
    truncated: extractions.filter((extraction) => extraction.truncated).length,
  };
}

export async function importFichas(
  directory: string,
  model: string,
  { replace = false }: { replace?: boolean } = {},
): Promise<ImportSummary> {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(join(directory, MANIFEST_FILE), 'utf8')));
  if (manifest.fichaVersion !== FICHA_VERSION) {
    throw new Error(
      `A exportação é da ficha ${manifest.fichaVersion} e a atual é ${FICHA_VERSION}; exporte de novo`,
    );
  }

  const { answers, refused } = await readAnswers(directory);
  const exported = new Map(manifest.publications.map((item) => [String(item.id), item]));
  const stored = new Map(
    (await findPublications(manifest.publications.map((item) => item.id))).map((item) => [String(item.id), item]),
  );
  const summary: ImportSummary = {
    saved: 0,
    alreadySaved: 0,
    refused,
    unanswered: [...exported.keys()].filter((id) => !answers.has(id)).length,
  };

  for (const [key, candidates] of answers) {
    const item = exported.get(key);
    if (!item) {
      refused.push({ id: Number.isNaN(Number(key)) ? key : Number(key), reasons: ['id fora do manifesto'] });
      continue;
    }
    const publication = stored.get(key);
    const problem =
      findPublicationProblem(publication) ??
      (publication!.sourcesHash === item.sourcesHash
        ? undefined
        : 'a publicação ou os documentos mudaram desde a exportação');
    if (problem) {
      refused.push({ id: item.id, reasons: [problem] });
    } else if (!replace && publication!.savedVersion === FICHA_VERSION && publication!.savedSourcesHash === item.sourcesHash) {
      summary.alreadySaved++;
    } else {
      const reasons = await saveFirstValid(publication!, candidates, { model, sourcesHash: item.sourcesHash });
      if (reasons) refused.push({ id: item.id, reasons });
      else summary.saved++;
    }
  }

  await writeFile(join(directory, REFUSED_FILE), JSON.stringify(refused, null, 2));
  await relinkPublications();
  return summary;
}

function splitInBatches(entries: string[], size: number): string[] {
  const batches: string[][] = [];
  let characters = 0;
  for (const entry of entries) {
    const current = batches.at(-1);
    if (current && current.length < size && characters + entry.length <= MAX_BATCH_CHARS) {
      current.push(entry);
      characters += entry.length;
    } else {
      batches.push([entry]);
      characters = entry.length;
    }
  }
  return batches.map((batch) => batch.join(''));
}

async function readAnswers(directory: string) {
  const files = (await readdir(directory))
    .filter((file) => ANSWER_FILE.test(file))
    .toSorted((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  const answers = new Map<string, unknown[]>();
  const refused: Refusal[] = [];

  for (const file of files) {
    try {
      const content = answersSchema.parse(JSON.parse(await readFile(join(directory, file), 'utf8')));
      for (const [id, ficha] of Object.entries(content)) answers.set(id, [ficha, ...(answers.get(id) ?? [])]);
    } catch {
      refused.push({ id: null, file, reasons: ['o arquivo não é um objeto JSON'] });
    }
  }
  return { answers, refused };
}

export function findPublicationProblem(publication: Publication | undefined): string | undefined {
  if (!publication) return 'a publicação não está mais no site';
  if (isResultPost(publication.title)) return 'é publicação de resultado';
  return undefined;
}

export async function saveFirstValid(
  publication: Publication,
  candidates: unknown[],
  { model, sourcesHash }: { model: string; sourcesHash: string },
): Promise<string[] | undefined> {
  const { sourceText } = buildExtractionMessages(toExtractionInput(publication));
  let reasons: string[] | undefined;

  for (const candidate of candidates) {
    try {
      const ficha = parseFicha(candidate, sourceText);
      const { id, rawHash } = publication;
      await saveFicha(id, ficha, { model, version: FICHA_VERSION, rawHash, sourcesHash });
      return undefined;
    } catch (error) {
      if (!(error instanceof Error) || !error.message.startsWith('Ficha inválida')) throw error;
      reasons ??= [error.message];
    }
  }
  return reasons;
}
