export const MAX_PREVIOUS_EDITIONS = 5;

export type EditionDates = { id: number; publishedAt: string; deadline: string | null };

function compareEditions(a: EditionDates, b: EditionDates): number {
  return (
    (a.deadline ?? a.publishedAt).localeCompare(b.deadline ?? b.publishedAt) ||
    a.publishedAt.localeCompare(b.publishedAt) ||
    a.id - b.id
  );
}

export function pickPreviousEditions<Edition extends EditionDates>(
  current: EditionDates,
  sameProgram: Edition[],
): Edition[] {
  return sameProgram
    .filter((edition) => compareEditions(edition, current) < 0)
    .toSorted((a, b) => compareEditions(b, a))
    .slice(0, MAX_PREVIOUS_EDITIONS);
}
