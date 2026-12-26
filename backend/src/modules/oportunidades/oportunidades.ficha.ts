import { z } from 'zod';
import { AUDIENCE_VALUES, SCHOLARSHIP_VALUES } from './oportunidades.details.ts';

export const PUBLICATION_KIND_VALUES = ['abertura', 'retificacao', 'resultado', 'noticia'] as const;
export const KIND_VALUES = ['intercambio', 'cursos_descontos', 'eventos_premios', 'auxilios'] as const;
export const PROGRAM_VALUES = ['elap', 'outgoing', 'escala_grado', 'uhk', 'rwu', 'offenburg', 'phw'] as const;
export const LANGUAGE_VALUES = ['ingles', 'espanhol', 'frances', 'alemao', 'italiano', 'mandarim', 'portugues', 'outro'] as const;

const text = z.string().trim().min(1);
const textList = uniqueList(text);
const date = z.iso.date();

const fichaSchema = z.strictObject({
  publicationKind: z.enum(PUBLICATION_KIND_VALUES),
  kind: z.enum(KIND_VALUES).nullable(),
  program: z.enum(PROGRAM_VALUES).nullable(),
  ufscSelection: z.boolean(),
  opensAt: date.nullable(),
  deadline: date.nullable(),
  deadlineEvidence: text.nullable(),
  countries: uniqueList(z.string().regex(/^[A-Z]{2}$/)).transform((codes) => codes.toSorted()),
  scholarship: z.enum(SCHOLARSHIP_VALUES),
  audience: uniqueList(z.enum(AUDIENCE_VALUES)).transform((audience) => inListOrder(audience, AUDIENCE_VALUES)),
  languages: uniqueList(z.enum(LANGUAGE_VALUES)).transform((languages) => inListOrder(languages, LANGUAGE_VALUES)),
  online: z.boolean(),
  summary: text,
  benefits: textList,
  eligibility: text.nullable(),
  eligibleCourses: textList,
  steps: textList,
  vacancies: z.int().positive().nullable(),
  contact: z.email().nullable(),
  applyUrl: z.url({ protocol: /^https?$/ }).nullable(),
});

export type Ficha = z.infer<typeof fichaSchema>;

type Problem = [field: keyof Ficha, reason: string];

const OPPORTUNITY_KINDS: Ficha['publicationKind'][] = ['abertura', 'retificacao'];

const EMPTY_WITHOUT_OPPORTUNITY: Partial<Ficha> = {
  kind: null,
  opensAt: null,
  deadline: null,
  deadlineEvidence: null,
  scholarship: 'nao_informado',
  audience: [],
  languages: [],
  online: false,
  benefits: [],
  eligibility: null,
  eligibleCourses: [],
  steps: [],
  vacancies: null,
  applyUrl: null,
};

const MONTH_NAMES = [
  ['janeiro', 'enero', 'january'],
  ['fevereiro', 'febrero', 'february'],
  ['marco', 'marzo', 'march'],
  ['abril', 'april'],
  ['maio', 'mayo', 'may'],
  ['junho', 'junio', 'june'],
  ['julho', 'julio', 'july'],
  ['agosto', 'august'],
  ['setembro', 'septiembre', 'september'],
  ['outubro', 'octubre', 'october'],
  ['novembro', 'noviembre', 'november'],
  ['dezembro', 'diciembre', 'december'],
];

export function parseFicha(input: unknown, sourceText: string): Ficha {
  const parsed = fichaSchema.safeParse(input, { error: describeIssue });
  if (!parsed.success) {
    return reject(parsed.error.issues.map((issue) => `${issue.path.join('.') || 'ficha'}: ${issue.message}`));
  }
  const ficha = parsed.data;
  const problems = [
    ...findCoherenceProblems(ficha),
    ...findDateProblems(ficha, sourceText),
    ...findSourceProblems(ficha, sourceText),
  ];
  if (problems.length > 0) return reject(problems.map(([field, reason]) => `${field}: ${reason}`));
  return ficha;
}

function reject(reasons: string[]): never {
  throw new Error(`Ficha inválida: ${reasons.join('; ')}`);
}

function describeIssue(issue: z.core.$ZodRawIssue): string {
  if (issue.code === 'unrecognized_keys') return `campos desconhecidos: ${issue.keys.join(', ')}`;
  if (issue.input === undefined) return 'campo ausente';
  return `valor inválido ${JSON.stringify(issue.input)}`;
}

function uniqueList<T extends z.ZodType>(item: T) {
  return z.array(item).refine((items) => new Set(items).size === items.length, { error: 'item repetido' });
}

function inListOrder<T>(items: T[], order: readonly T[]): T[] {
  return items.toSorted((a, b) => order.indexOf(a) - order.indexOf(b));
}

function findCoherenceProblems(ficha: Ficha): Problem[] {
  if (!OPPORTUNITY_KINDS.includes(ficha.publicationKind)) {
    return Object.entries(EMPTY_WITHOUT_OPPORTUNITY)
      .filter(([field, empty]) => JSON.stringify(ficha[field as keyof Ficha]) !== JSON.stringify(empty))
      .map(([field]) => [field as keyof Ficha, `deve ficar vazio quando a publicação é ${ficha.publicationKind}`]);
  }
  const problems: Problem[] = [];
  if (ficha.kind === null) problems.push(['kind', `obrigatório quando a publicação é ${ficha.publicationKind}`]);
  if (ficha.languages.length > 0 && ficha.kind !== 'cursos_descontos') {
    problems.push(['languages', 'só vale para cursos_descontos']);
  }
  return problems;
}

function findDateProblems({ opensAt, deadline, deadlineEvidence }: Ficha, sourceText: string): Problem[] {
  const problems: Problem[] = [];
  if (opensAt && deadline && opensAt > deadline) problems.push(['opensAt', 'é posterior ao prazo (deadline)']);
  if (!deadline) {
    if (deadlineEvidence) problems.push(['deadlineEvidence', 'só vale quando há prazo (deadline)']);
    return problems;
  }
  if (!deadlineEvidence) {
    problems.push(['deadlineEvidence', 'obrigatório quando há prazo (deadline)']);
  } else if (!appearsIn(deadlineEvidence, sourceText)) {
    problems.push(['deadlineEvidence', 'o trecho não está no texto da fonte']);
  } else if (!mentionsDay(deadlineEvidence, deadline)) {
    problems.push(['deadlineEvidence', `o trecho não comprova o dia ${deadline}`]);
  }
  return problems;
}

function findSourceProblems({ applyUrl, contact }: Ficha, sourceText: string): Problem[] {
  const problems: Problem[] = [];
  if (applyUrl && !listUrls(sourceText).includes(applyUrl)) {
    problems.push(['applyUrl', 'o endereço não está no texto da fonte']);
  }
  if (contact && !sourceText.toLowerCase().includes(contact.toLowerCase())) {
    problems.push(['contact', 'o e-mail não está no texto da fonte']);
  }
  return problems;
}

function stripMarkdown(markdown: string): string {
  return markdown
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:[-+]|\d+\\?\.)\s+/gm, '')
    .replace(/[\\*_#>`~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function appearsIn(evidence: string, sourceText: string): boolean {
  const characters = [...stripMarkdown(evidence).replaceAll(' ', '')];
  if (characters.length === 0) return false;
  const pattern = characters.map((character) => character.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(' ?');
  const startGuard = /\d/.test(characters[0]!) ? '(?<!\\d)' : '';
  const endGuard = /\d/.test(characters.at(-1)!) ? '(?!\\d)' : '';
  return new RegExp(`${startGuard}${pattern}${endGuard}`).test(stripMarkdown(sourceText));
}

function mentionsDay(evidence: string, deadline: string): boolean {
  const plain = stripMarkdown(evidence).normalize('NFD').replace(/\p{M}/gu, '');
  const [year, month, day] = deadline.split('-').map(Number) as [number, number, number];
  const names = MONTH_NAMES[month - 1]!.join('|');
  const dayNumber = `(?<!\\d)0?${day}(?:º|°|st|nd|rd|th)?`;
  const writtenYear = '(?: ?(?:de|del|,)? ?(\\d{4}))?';
  const forms = [
    `(?<!\\d)(\\d{4})-0?${month}-0?${day}(?!\\d)`,
    `(?<!\\d)0?${day} ?/ ?0?${month}(?!\\d)(?: ?/ ?(\\d{4}|\\d{2}))?`,
    `${dayNumber}(?!\\d)(?: ?(?:de |of )?)(?:${names})${writtenYear}`,
    `(?:${names}) ${dayNumber}(?!\\d)${writtenYear}`,
    `${dayNumber}(?!\\d) (?:e|a|y|and) \\d{1,2}º? (?:de )?(?:${names})${writtenYear}`,
  ];
  return forms.some((form) =>
    [...plain.matchAll(new RegExp(form, 'g'))].some(([, found]) => !found || Number(found) % 100 === year % 100),
  );
}

function listUrls(sourceText: string): string[] {
  const unescaped = sourceText.replace(/\\([_*()[\]])/g, '$1');
  const found = unescaped.match(/https?:\/\/[^\s<>()[\]"']+/g) ?? [];
  return found
    .map((url) => url.replace(/[.,;:]+$/, ''))
    .flatMap((url) => [url, url.replace(/;jsessionid=[^?#]*/i, '')]);
}
