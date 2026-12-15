export const SCHOLARSHIP_VALUES = ['sim', 'nao', 'nao_informado'] as const;
export const AUDIENCE_VALUES = ['graduacao', 'pos_graduacao', 'docentes_pesquisadores', 'outros'] as const;

export type Scholarship = (typeof SCHOLARSHIP_VALUES)[number];
export type Audience = (typeof AUDIENCE_VALUES)[number];

export type OportunidadeDetails = {
  wpId: number;
  countries: string[];
  deadline: string | null;
  scholarship: Scholarship;
  audience: Audience[];
};

type Fail = (reason: string) => never;

export function parseDetails(input: unknown): OportunidadeDetails {
  const raw = (input ?? {}) as Record<string, unknown>;
  const { wpId } = raw;
  if (typeof wpId !== 'number' || !Number.isInteger(wpId) || wpId <= 0) {
    throw new Error(`Ficha sem um id do post válido: ${JSON.stringify(wpId)}`);
  }
  const fail: Fail = (reason) => {
    throw new Error(`Ficha inválida (post ${wpId}): ${reason}`);
  };

  return {
    wpId,
    countries: parseList(raw.countries, 'país', 'não é um código ISO de país', isCountryCode, fail).sort(),
    deadline: parseDeadline(raw.deadline, fail),
    scholarship: isScholarship(raw.scholarship) ? raw.scholarship : fail(`bolsa ${JSON.stringify(raw.scholarship)} fora da lista`),
    audience: parseList(raw.audience, 'público', 'fora da lista', isAudience, fail).sort(
      (a, b) => AUDIENCE_VALUES.indexOf(a) - AUDIENCE_VALUES.indexOf(b),
    ),
  };
}

function parseList<T extends string>(
  value: unknown,
  field: string,
  invalidReason: string,
  accepts: (item: unknown) => item is T,
  fail: Fail,
): T[] {
  if (!Array.isArray(value)) return fail(`${field} deveria ser uma lista`);
  const seen = new Set<T>();
  for (const item of value) {
    if (!accepts(item)) return fail(`${field} ${JSON.stringify(item)} ${invalidReason}`);
    if (seen.has(item)) return fail(`${field} repetido: "${item}"`);
    seen.add(item);
  }
  return [...seen];
}

function parseDeadline(value: unknown, fail: Fail): string | null {
  if (value === null) return null;
  const isRealDate =
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
  return isRealDate ? value : fail(`prazo ${JSON.stringify(value)} não é uma data válida (AAAA-MM-DD)`);
}

function isCountryCode(item: unknown): item is string {
  return typeof item === 'string' && /^[A-Z]{2}$/.test(item);
}

function isScholarship(item: unknown): item is Scholarship {
  return (SCHOLARSHIP_VALUES as readonly unknown[]).includes(item);
}

function isAudience(item: unknown): item is Audience {
  return (AUDIENCE_VALUES as readonly unknown[]).includes(item);
}
