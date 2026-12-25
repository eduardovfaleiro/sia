import type { Continent, Convenio } from './universidades.types.ts';

const SITE_ALIASES: [name: string, code: string][] = [
  ['Holanda', 'NL'],
  ['India', 'IN'],
  ['República Democrática do Congo', 'CD'],
  ['República Tcheca', 'CZ'],
];

const COUNTRY_CODES = new Map([...portugueseCountryNames(), ...SITE_ALIASES]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const LIST_START = 'id="accordiondiv"';
const COUNTRY_OR_TABLE = /<h3[^>]*>([\s\S]*?)<\/h3>|<table[^>]*>([\s\S]*?)<\/table>/g;
const ROW = /<tr[^>]*>\s*<td[^>]*>\s*<b>([^<]*)<\/b>([\s\S]*?)<\/td>\s*<\/tr>/g;

export function parseConveniosPage(html: string, continent: Continent): Convenio[] {
  const convenios: Convenio[] = [];
  let country: string | undefined;

  for (const [, heading, table] of listSection(html).matchAll(COUNTRY_OR_TABLE)) {
    if (heading !== undefined) country = toCountryCode(toLine(heading) ?? '');
    else if (table !== undefined) convenios.push(toConvenio(readRows(table), country, continent));
  }

  if (convenios.length === 0) {
    throw new Error(`Nenhum convênio na página de ${continent}: o site da SINTER provavelmente mudou`);
  }
  return convenios;
}

function portugueseCountryNames(): [name: string, code: string][] {
  const displayNames = new Intl.DisplayNames('pt-BR', { type: 'region', fallback: 'none' });
  const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

  return letters
    .flatMap((first) => letters.map((second) => first + second))
    .filter((code) => Intl.getCanonicalLocales(`und-${code}`)[0] === `und-${code}`)
    .flatMap((code) => {
      const name = displayNames.of(code);
      return name ? [[name, code] as [string, string]] : [];
    });
}

function listSection(html: string): string {
  const start = html.indexOf(LIST_START);
  return start === -1 ? '' : html.slice(start);
}

function toCountryCode(name: string): string {
  const code = COUNTRY_CODES.get(name);
  if (!code) throw new Error(`País desconhecido na página de convênios: "${name}"`);
  return code;
}

function readRows(table: string): Map<string, string> {
  return new Map(
    Array.from(table.matchAll(ROW), ([, label = '', value = '']) => [label.replace(/:\s*$/, '').trim(), value]),
  );
}

function toConvenio(rows: Map<string, string>, country: string | undefined, continent: Continent): Convenio {
  const institution = toLine(rows.get('Instituicão'));
  if (!institution) throw new Error(`Bloco de convênio sem instituição na página de ${continent}`);
  if (!country) throw new Error(`Convênio de "${institution}" sem título de país na página de ${continent}`);

  return {
    institution,
    country,
    continent,
    area: toLine(rows.get('Área')),
    website: toUrl(rows.get('Site')),
    startsAt: toIsoDate(rows.get('Início')),
    endsAt: toIsoDate(rows.get('Término')),
    notes: toMultilineText(rows.get('Observações')),
    acceptsExchange: toAcceptsExchange(rows.get('Disponibilidade para Intercâmbio'), institution),
    location: toUrl(rows.get('Localização')),
  };
}

function toAcceptsExchange(value: string | undefined, institution: string): boolean {
  const answer = toLine(value);
  if (answer === 'Sim') return true;
  if (answer === 'Não') return false;
  throw new Error(`Disponibilidade para intercâmbio inesperada em "${institution}": "${answer ?? ''}"`);
}

function toMultilineText(value: string | undefined): string | null {
  const text = decodeHtmlEntities((value ?? '').replace(/\r\n?/g, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ''))
    .replace(/[^\S\n]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text || null;
}

function toLine(value: string | undefined): string | null {
  return toMultilineText(value)?.replace(/\s+/g, ' ') ?? null;
}

function toUrl(value: string | undefined): string | null {
  const href = value?.match(/href=(['"])(.*?)\1/)?.[2];
  const candidate = href === undefined ? toLine(value) : decodeHtmlEntities(href).trim();
  if (!candidate || !URL.canParse(candidate)) return null;

  const { protocol, hostname } = new URL(candidate);
  const isWeb = protocol === 'http:' || protocol === 'https:';
  return isWeb && /^([^.]+\.)+[^.]{2,}$/.test(hostname) ? candidate : null;
}

function toIsoDate(value: string | undefined): string | null {
  const match = toLine(value)?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;

  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (original, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)));
    return NAMED_ENTITIES[code.toLowerCase()] ?? original;
  });
}
