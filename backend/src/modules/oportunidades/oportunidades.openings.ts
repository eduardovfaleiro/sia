export type OpeningDates = { opensAt: string | null; publishedAt: string; deadline: string | null };

type Opening = { time: number; dayOfYear: number };

const DAY_MS = 86_400_000;
const YEAR_DAYS = 365;
const RECENT_DAYS = 3 * YEAR_DAYS;
const SAME_SEASON_DAYS = 21;
const MIN_DAYS_BETWEEN_EDITIONS = 180;
const MAX_DAYS_FROM_POST_TO_DEADLINE = 120;
const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

function openingDay({ opensAt, publishedAt, deadline }: OpeningDates): string | null {
  if (opensAt) return opensAt;
  if (deadline && daysBetween(publishedAt, deadline) > MAX_DAYS_FROM_POST_TO_DEADLINE) return null;
  return publishedAt;
}

function toOpening(day: string): Opening {
  const [, month, date] = day.split('-').map(Number) as [number, number, number];
  return { time: Date.parse(day), dayOfYear: (Date.UTC(2001, month - 1, date) - Date.UTC(2001, 0, 1)) / DAY_MS };
}

function startAfterLargestGap(openings: Opening[]): Opening[] {
  const sorted = openings.toSorted((a, b) => a.dayOfYear - b.dayOfYear);
  const gapBefore = sorted.map(({ dayOfYear }, index) => {
    const previous = sorted[index - 1]?.dayOfYear ?? sorted[sorted.length - 1]!.dayOfYear - YEAR_DAYS;
    return dayOfYear - previous;
  });
  const start = gapBefore.indexOf(Math.max(...gapBefore));
  return [
    ...sorted.slice(start),
    ...sorted.slice(0, start).map((opening) => ({ ...opening, dayOfYear: opening.dayOfYear + YEAR_DAYS })),
  ];
}

function groupBySeason(openings: Opening[]): Opening[][] {
  const seasons: Opening[][] = [];
  for (const opening of startAfterLargestGap(openings)) {
    const season = seasons.at(-1);
    if (season && opening.dayOfYear - season[0]!.dayOfYear <= SAME_SEASON_DAYS) season.push(opening);
    else seasons.push([opening]);
  }
  return seasons;
}

function repeatsAcrossYears(season: Opening[]): boolean {
  const times = season.map(({ time }) => time);
  return (Math.max(...times) - Math.min(...times)) / DAY_MS >= MIN_DAYS_BETWEEN_EDITIONS;
}

function partOfMonth(date: number): string {
  if (date <= 10) return 'início';
  return date <= 20 ? 'meio' : 'fim';
}

function describeSeason(season: Opening[]): string {
  const [first, last] = [season[0]!, season.at(-1)!].map(({ dayOfYear }) => {
    const date = new Date(Date.UTC(2001, 0, 1 + (dayOfYear % YEAR_DAYS)));
    return { month: MONTHS[date.getUTCMonth()]!, part: partOfMonth(date.getUTCDate()) };
  }) as [{ month: string; part: string }, { month: string; part: string }];

  if (first.month !== last.month) return `entre ${first.month} e ${last.month}`;
  return first.part === last.part ? `${first.part} de ${first.month}` : first.month;
}

export function estimateOpenings(editions: OpeningDates[], today: string): string[] {
  const openings = editions
    .map(openingDay)
    .filter((day) => day !== null)
    .filter((day) => daysBetween(day, today) <= RECENT_DAYS)
    .map(toOpening);
  if (openings.length < 2) return [];

  return groupBySeason(openings)
    .filter(repeatsAcrossYears)
    .toSorted((a, b) => (a[0]!.dayOfYear % YEAR_DAYS) - (b[0]!.dayOfYear % YEAR_DAYS))
    .map(describeSeason);
}
