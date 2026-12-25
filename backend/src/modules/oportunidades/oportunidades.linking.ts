import type { PUBLICATION_KIND_VALUES } from './oportunidades.ficha.ts';
import type { PublicationSource } from './oportunidades.source.ts';

export type LinkablePublication = {
  id: number;
  source: PublicationSource;
  title: string;
  link: string;
  publishedAt: string;
  publicationKind: (typeof PUBLICATION_KIND_VALUES)[number] | null;
  program: string | null;
  deadline: string | null;
  documentUrls: string[];
  linkedUrls: string[];
};

type Profile = {
  id: number;
  isOpening: boolean;
  time: number;
  program: string | null;
  deadline: string | null;
  edition: string | null;
  notice: string | null;
  documentNotices: Set<string>;
  modality: string | null;
  exactTitle: string;
  baseTitle: string;
  url: string;
  linkedUrls: Set<string>;
  documentUrls: string[];
};

type Group = Profile[];

type Signal = (groups: Group[]) => Group[];

const DAY_MS = 86_400_000;
const RETIFICATION_WINDOW_MS = 240 * DAY_MS;
const SAME_TITLE_WINDOW_MS = 60 * DAY_MS;

const HOST_ALIASES: Record<string, string> = {
  'sinter.paginas.ufsc.br': 'sinter.ufsc.br',
  'oportunidadesinternacionais.paginas.ufsc.br': 'oportunidadesinternacionais.ufsc.br',
};

export function linkPublications(publications: LinkablePublication[]): Map<number, number | null> {
  const mainIds = new Map<number, number | null>(publications.map(({ id }) => [id, null]));
  const profiles = publications
    .filter(({ publicationKind }) => publicationKind === 'abertura' || publicationKind === 'retificacao')
    .map(toProfile)
    .toSorted((a, b) => a.time - b.time || a.id - b.id);
  const openings = profiles.filter((profile) => profile.isOpening);
  const retifications = profiles.filter((profile) => !profile.isOpening);
  const sharedDocuments = findGeneralDocuments(openings);
  const groups: Group[] = [];

  for (const opening of openings) {
    addToGroup(groups, findSameOpening(opening, groups, sharedDocuments), opening);
  }
  for (const retification of retifications) {
    addToGroup(groups, findRetified(retification, groups, sharedDocuments), retification);
  }

  for (const [main, ...others] of groups) {
    for (const other of others) mainIds.set(other.id, main!.id);
  }
  return mainIds;
}

function addToGroup(groups: Group[], group: Group | undefined, profile: Profile): void {
  if (group) group.push(profile);
  else groups.push([profile]);
}

function findSameOpening(opening: Profile, groups: Group[], generalDocuments: Set<string>): Group | undefined {
  const matches = groups.filter(
    (group) => isCompatible(opening, group) && group.some((other) => isSameOpening(opening, other, generalDocuments)),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

function isSameOpening(a: Profile, b: Profile, generalDocuments: Set<string>): boolean {
  const sameTitle = a.exactTitle === b.exactTitle && Math.abs(a.time - b.time) <= SAME_TITLE_WINDOW_MS;
  const sameProgram = a.program !== null && a.program === b.program;
  const sameDeadline = a.deadline !== null && a.deadline === b.deadline;
  const corroborated =
    sameProgram || sameDeadline || isEqualAndKnown(a.edition, b.edition) || isEqualAndKnown(a.notice, b.notice);

  const samePage = sameProgram && (pointsToCurrentPage(a, b) || pointsToCurrentPage(b, a));

  return sameTitle || samePage || (sameProgram && sameDeadline) || (corroborated && sharesDocument(a, b, generalDocuments));
}

function pointsToCurrentPage(opening: Profile, page: Profile): boolean {
  if (opening.deadline !== null || page.deadline === null || !opening.linkedUrls.has(page.url)) return false;
  const untilDeadline = Date.parse(page.deadline) - opening.time;
  return untilDeadline >= 0 && untilDeadline <= RETIFICATION_WINDOW_MS;
}

function findRetified(retification: Profile, groups: Group[], generalDocuments: Set<string>): Group | undefined {
  let candidates = groups.filter(
    (group) =>
      isCompatible(retification, group) &&
      group.some((member) => (member.isOpening || member === group[0]) && isRecentEnough(retification, member)),
  );

  const signals: Signal[] = [
    (groups) => groups.filter((group) => group.some((member) => retification.linkedUrls.has(member.url))),
    (groups) => groups.filter((group) => group.some((member) => sharesDocument(retification, member, generalDocuments))),
    (groups) => groups.filter((group) => group.some((member) => isSameNotice(retification, member))),
    (groups) => findByProgram(retification, groups),
    (groups) => groups.filter((group) => group.some((member) => member.baseTitle === retification.baseTitle)),
  ];

  for (const signal of signals) {
    const matches = signal(candidates);
    if (matches.length === 1) return matches[0];
    if (matches.length > 1) candidates = matches;
  }
  return undefined;
}

function findByProgram(retification: Profile, groups: Group[]): Group[] {
  const matches = groups.filter((group) => group.some((member) => isSameProgramEdition(retification, member)));
  if (retification.edition !== null || matches.length === 0) return matches;
  return [matches.reduce((latest, group) => (group[0]!.time > latest[0]!.time ? group : latest))];
}

function isSameProgramEdition(retification: Profile, member: Profile): boolean {
  if (retification.program === null || retification.program !== member.program) return false;
  return retification.edition === null || retification.edition === member.edition;
}

function isSameNotice(retification: Profile, member: Profile): boolean {
  if (retification.notice === null) return false;
  return member.notice === null ? member.documentNotices.has(retification.notice) : member.notice === retification.notice;
}

function isRecentEnough(retification: Profile, member: Profile): boolean {
  const age = retification.time - member.time;
  return age >= 0 && (age <= RETIFICATION_WINDOW_MS || isSameNotice(retification, member));
}

function isCompatible(profile: Profile, group: Group): boolean {
  return group.every(
    (member) =>
      !differs(profile.program, member.program) &&
      !differs(profile.edition, member.edition) &&
      !differs(profile.notice, member.notice) &&
      !differs(profile.modality, member.modality),
  );
}

function differs(a: string | null, b: string | null): boolean {
  return a !== null && b !== null && a !== b;
}

function isEqualAndKnown(a: string | null, b: string | null): boolean {
  return a !== null && a === b;
}

function sharesDocument(a: Profile, b: Profile, generalDocuments: Set<string>): boolean {
  return a.documentUrls.some((url) => !generalDocuments.has(url) && b.documentUrls.includes(url));
}

function findGeneralDocuments(openings: Profile[]): Set<string> {
  const holders = new Map<string, Profile[]>();
  const general = new Set<string>();

  for (const opening of openings) {
    for (const url of opening.documentUrls) {
      const others = holders.get(url) ?? [];
      if (!isCompatible(opening, others)) general.add(url);
      holders.set(url, [...others, opening]);
    }
  }
  return general;
}

function toProfile(publication: LinkablePublication): Profile {
  const title = normalizeText(publication.title);
  const exactTitle = stripStatusMarkers(title);

  return {
    id: publication.id,
    isOpening: publication.publicationKind === 'abertura',
    time: Date.parse(publication.publishedAt),
    program: publication.program,
    deadline: publication.deadline,
    edition: /\b20\d{2}\.[12]\b/.exec(title)?.[0] ?? null,
    notice: parseNotice(title),
    documentNotices: new Set(publication.documentUrls.map(parseFileNotice).filter((notice) => notice !== null)),
    modality: /\bescala (?:de )?(?:estudiantes de )?(docente|posgrado|gestores|grado)/.exec(title)?.[1] ?? null,
    exactTitle: toWords(exactTitle),
    baseTitle: toWords(stripDeadline(exactTitle)),
    url: normalizeUrl(publication.link),
    linkedUrls: new Set(publication.linkedUrls.map(normalizeUrl)),
    documentUrls: publication.documentUrls.map(normalizeUrl),
  };
}

function normalizeText(title: string): string {
  return decodeEntities(title)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\u2012-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

const NAMED_ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (original, code: string) => {
    if (code[0] !== '#') return NAMED_ENTITIES[code.toLowerCase()] ?? original;
    const isHex = code[1]?.toLowerCase() === 'x';
    return String.fromCodePoint(parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10));
  });
}

function stripStatusMarkers(title: string): string {
  return title
    .replace(/^(?:\[(?:prorroga|alteracao|retifica|errata|atualizacao)[^\]]*\] ?)+/, '')
    .replace(/^(?:retificacao|errata|prorrogacao)(?: \d+)?(?: (?:de|do|da|ao)(?: cronograma(?: de atividades)?)?)? ?[-:]? ?/, '')
    .replace(/ ?- ?(?:retificacao|alteracao|prorrogacao|adiamento)\b.*$/, '');
}

function stripDeadline(title: string): string {
  return title
    .replace(/ ?\((?:(?:prazo|inscricoes)\b|ate )[^)]*\)/g, '')
    .replace(/ ?- ?(?:prazo\b|inscricoes (?:prorrogadas )?ate\b|ate ).*$/, '');
}

function toWords(title: string): string {
  return title.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function parseNotice(title: string): string | null {
  const match =
    /\b(edital|chamada)(?: conjunt[oa]| interna| publica)* (?:n ?[.o°º]* ?)?(\d+)((?: ?[/ -] ?(?:sinter|propg|propesq|proex|prograd|sead|ichin|cce|nilt|cplm|unesco|faubai|20\d{2})\b)+)/.exec(
      title,
    );
  if (!match) return null;

  const [, type, number, suffix] = match;
  const parts = suffix!.match(/[a-z]+|\d+/g)!;
  const year = parts.find((part) => /^\d+$/.test(part));
  const series = parts.filter((part) => !/^\d+$/.test(part)).toSorted();
  if (!year || series.length === 0) return null;
  return `${type} ${Number(number)}/${year}/${series.join('-')}`;
}

function parseFileNotice(address: string): string | null {
  const fileName = URL.parse(address)?.pathname.split('/').at(-1) ?? '';
  return parseNotice(normalizeText(fileName.replace(/[_-]+/g, ' ')));
}

function normalizeUrl(address: string): string {
  const url = URL.parse(address);
  if (!url) return address;
  url.searchParams.delete('lang');
  const host = HOST_ALIASES[url.host] ?? url.host;
  return `${host}${url.pathname.replace(/\/+$/, '')}${url.search}`;
}
