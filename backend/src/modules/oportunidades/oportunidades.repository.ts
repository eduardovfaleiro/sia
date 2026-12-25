import { and, arrayContains, desc, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import type { CalendarOpportunity } from './oportunidades.calendar.ts';
import type { Ficha } from './oportunidades.ficha.ts';
import { oportunidadesAi } from './oportunidades.schema.ts';
import type {
  CalendarFilters,
  CountryCount,
  LanguageCount,
  OportunidadeKind,
  OportunidadesFilterOptions,
  OportunidadesFilters,
} from './oportunidades.types.ts';

export type PageRequest = { page: number; pageSize: number };

const MAX_PREVIOUS_EDITIONS = 5;

const stillRelevant = sql`(
  ${oportunidadesAi.status} = 'aberta'
  or (
    ${oportunidadesAi.status} <> 'encerrada'
    and ${oportunidadesAi.publishedAt} >= ((now() at time zone 'America/Sao_Paulo')::date - interval '6 months')::date
  )
)`;

type RowFilters = CalendarFilters & { status: OportunidadesFilters['status'] };

const conditionFor: Record<keyof RowFilters, (filters: RowFilters) => SQL | undefined> = {
  kind: ({ kind }) => (kind ? eq(oportunidadesAi.kind, kind) : undefined),
  status: ({ status }) => (status === 'em_aberto' ? stillRelevant : undefined),
  country: ({ country }) => (country ? arrayContains(oportunidadesAi.countries, [country]) : undefined),
  scholarshipOnly: ({ scholarshipOnly }) => (scholarshipOnly ? eq(oportunidadesAi.scholarship, 'sim') : undefined),
  ufscSelectionOnly: ({ ufscSelectionOnly }) =>
    ufscSelectionOnly ? eq(oportunidadesAi.ufscSelection, true) : undefined,
  language: ({ language }) => (language ? arrayContains(oportunidadesAi.languages, [language]) : undefined),
  onlineOnly: ({ onlineOnly }) => (onlineOnly ? eq(oportunidadesAi.online, true) : undefined),
};

function matching(filters: RowFilters, ignored?: keyof RowFilters): SQL {
  const names = Object.keys(conditionFor) as (keyof RowFilters)[];
  const conditions = names.filter((name) => name !== ignored).map((name) => conditionFor[name](filters));
  return and(...conditions) ?? sql`true`;
}

function orderFor({ status }: OportunidadesFilters): SQL[] {
  const byPublication = [desc(oportunidadesAi.publishedAt), desc(oportunidadesAi.id)];
  if (status === 'todas') return byPublication;

  const openFirst = sql`case when ${oportunidadesAi.status} = 'aberta' then 0 else 1 end`;
  const closestDeadline = sql`case when ${oportunidadesAi.status} = 'aberta' then ${oportunidadesAi.deadline} end`;
  return [openFirst, closestDeadline, ...byPublication];
}

const cardColumns = {
  id: oportunidadesAi.id,
  title: oportunidadesAi.title,
  kind: oportunidadesAi.kind,
  summary: oportunidadesAi.summary,
  publishedAt: oportunidadesAi.publishedAt,
  opensAt: oportunidadesAi.opensAt,
  deadline: oportunidadesAi.deadline,
  status: oportunidadesAi.status,
  countries: oportunidadesAi.countries,
  scholarship: oportunidadesAi.scholarship,
  audience: oportunidadesAi.audience,
  ufscSelection: oportunidadesAi.ufscSelection,
  languages: oportunidadesAi.languages,
  online: oportunidadesAi.online,
};

export async function findActiveOportunidades({ page, pageSize }: PageRequest, filters: OportunidadesFilters) {
  return db
    .select(cardColumns)
    .from(oportunidadesAi)
    .where(matching(filters))
    .orderBy(...orderFor(filters))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

export type StoredOportunidade = Awaited<ReturnType<typeof findActiveOportunidades>>[number];

export async function findOportunidadeById(id: number) {
  const [found] = await db
    .select({
      ...cardColumns,
      program: oportunidadesAi.program,
      link: oportunidadesAi.link,
      benefits: oportunidadesAi.benefits,
      eligibility: oportunidadesAi.eligibility,
      eligibleCourses: oportunidadesAi.eligibleCourses,
      steps: oportunidadesAi.steps,
      vacancies: oportunidadesAi.vacancies,
      contact: oportunidadesAi.contact,
      applyUrl: oportunidadesAi.applyUrl,
      deadlineEvidence: oportunidadesAi.deadlineEvidence,
      sources: oportunidadesAi.sources,
    })
    .from(oportunidadesAi)
    .where(eq(oportunidadesAi.id, id));
  return found;
}

export async function findOpenDeadlines(selection: CalendarFilters | { id: number }): Promise<CalendarOpportunity[]> {
  const selected =
    'id' in selection ? eq(oportunidadesAi.id, selection.id) : matching({ ...selection, status: 'todas' });

  const found = await db
    .select({
      id: oportunidadesAi.id,
      title: oportunidadesAi.title,
      summary: oportunidadesAi.summary,
      link: oportunidadesAi.link,
      deadline: oportunidadesAi.deadline,
      deadlineEvidence: oportunidadesAi.deadlineEvidence,
    })
    .from(oportunidadesAi)
    .where(and(eq(oportunidadesAi.status, 'aberta'), selected))
    .orderBy(oportunidadesAi.deadline, oportunidadesAi.id);

  return found.flatMap((row) => (row.deadline ? [{ ...row, deadline: row.deadline }] : []));
}

export async function findPreviousEditions(id: number, program: NonNullable<Ficha['program']>, publishedAt: string) {
  return db
    .select({
      id: oportunidadesAi.id,
      title: oportunidadesAi.title,
      opensAt: oportunidadesAi.opensAt,
      deadline: oportunidadesAi.deadline,
    })
    .from(oportunidadesAi)
    .where(
      and(
        eq(oportunidadesAi.program, program),
        sql`(${oportunidadesAi.publishedAt}, ${oportunidadesAi.id}) < (${publishedAt}::date, ${id}::int)`,
      ),
    )
    .orderBy(desc(oportunidadesAi.publishedAt), desc(oportunidadesAi.id))
    .limit(MAX_PREVIOUS_EDITIONS);
}

export async function countActiveOportunidades(filters: OportunidadesFilters): Promise<number> {
  return db.$count(oportunidadesAi, matching(filters));
}

export type OptionTotals = Omit<OportunidadesFilterOptions, 'countries' | 'languages'>;

function countWhere(...conditions: (SQL | undefined)[]) {
  return sql<number>`count(*) filter (where ${and(...conditions) ?? sql`true`})`.mapWith(Number);
}

export async function countOptions(filters: OportunidadesFilters): Promise<OptionTotals> {
  const tab = (kind: OportunidadeKind) => countWhere(eq(oportunidadesAi.kind, kind), conditionFor.status(filters));

  const [totals] = await db
    .select({
      kinds: {
        intercambio: tab('intercambio'),
        cursos_descontos: tab('cursos_descontos'),
        eventos_premios: tab('eventos_premios'),
        nao_processadas: tab('nao_processadas'),
      },
      statuses: {
        em_aberto: countWhere(matching(filters, 'status'), stillRelevant),
        todas: countWhere(matching(filters, 'status')),
      },
      scholarship: countWhere(matching(filters, 'scholarshipOnly'), eq(oportunidadesAi.scholarship, 'sim')),
      ufscSelection: countWhere(matching(filters, 'ufscSelectionOnly'), eq(oportunidadesAi.ufscSelection, true)),
      online: countWhere(matching(filters, 'onlineOnly'), eq(oportunidadesAi.online, true)),
    })
    .from(oportunidadesAi);
  return totals!;
}

async function countByListItem<Code extends string>(
  column: typeof oportunidadesAi.countries | typeof oportunidadesAi.languages,
  where: SQL,
): Promise<{ code: Code; total: number }[]> {
  const result = await db.execute<{ code: Code; total: number }>(sql`
    select code, count(*)::int as total
    from ${oportunidadesAi}, unnest(${column}) as code
    where ${where}
    group by code
    order by total desc, code
  `);
  return result.rows.map(({ code, total }) => ({ code, total }));
}

export async function countByCountry(filters: OportunidadesFilters): Promise<CountryCount[]> {
  return countByListItem(oportunidadesAi.countries, matching(filters, 'country'));
}

export async function countByLanguage(filters: OportunidadesFilters): Promise<LanguageCount[]> {
  return countByListItem(oportunidadesAi.languages, matching(filters, 'language'));
}
