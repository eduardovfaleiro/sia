import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { FICHA_VERSION } from './oportunidades.extraction.ts';
import { findPublicationProblem, saveFirstValid } from './oportunidades.fichas-files.ts';
import { relinkPublications } from './oportunidades.fichas-job.ts';
import { findCurrentFichas, findPublicationIds, findPublications } from './oportunidades.fichas-store.ts';
import { PUBLICATION_SOURCES, type PublicationSource } from './oportunidades.source.ts';

const lineSchema = z.strictObject({
  source: z.enum(PUBLICATION_SOURCES),
  wpId: z.int(),
  rawHash: z.string(),
  sourcesHash: z.string(),
  model: z.string(),
  version: z.literal(FICHA_VERSION),
  ficha: z.record(z.string(), z.unknown()),
});

type Line = z.infer<typeof lineSchema>;

export type LoadSummary = {
  saved: number;
  stale: number;
  alreadySaved: number;
  changed: number;
  missing: number;
  refused: { source: PublicationSource; wpId: number; reasons: string[] }[];
};

export async function dumpFichas(file: string): Promise<number> {
  const fichas = await findCurrentFichas(FICHA_VERSION);
  await writeFile(file, fichas.map((line) => `${JSON.stringify(line)}\n`).join(''));
  return fichas.length;
}

export async function loadFichas(file: string): Promise<LoadSummary> {
  const lines = (await readFile(file, 'utf8'))
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => lineSchema.parse(JSON.parse(line)));
  const ids = await findPublicationIds();
  const idOfLine = ({ source, wpId }: Line) => ids.get(`${source}:${wpId}`);
  const publications = new Map(
    (await findPublications(lines.map(idOfLine).filter((id) => id !== undefined))).map((item) => [item.id, item]),
  );
  const summary: LoadSummary = { saved: 0, stale: 0, alreadySaved: 0, changed: 0, missing: 0, refused: [] };

  for (const line of lines) {
    const publication = publications.get(idOfLine(line)!);
    if (!publication) {
      summary.missing++;
      continue;
    }
    if (publication.rawHash !== line.rawHash) {
      summary.changed++;
      continue;
    }
    const isSaved =
      publication.savedVersion === line.version &&
      [publication.sourcesHash, line.sourcesHash].includes(publication.savedSourcesHash!);
    if (isSaved) {
      summary.alreadySaved++;
      continue;
    }
    const problem = findPublicationProblem(publication);
    const reasons = problem
      ? [problem]
      : await saveFirstValid(publication, [line.ficha], { model: line.model, sourcesHash: line.sourcesHash });
    if (reasons) summary.refused.push({ source: line.source, wpId: line.wpId, reasons });
    else if (publication.sourcesHash === line.sourcesHash) summary.saved++;
    else summary.stale++;
  }

  await relinkPublications();
  return summary;
}
