import { and, arrayContains, desc, eq, ne, sql, type SQL } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidadesAi } from './oportunidades.schema.ts';
import type {
  CountryCount,
  OportunidadeAudience,
  OportunidadeScholarship,
  OportunidadeStatus,
  OportunidadeStatusFilter,
  OportunidadesFilters,
} from './oportunidades.types.ts';

export type StoredOportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: string;
  deadline: string | null;
  status: OportunidadeStatus;
  countries: string[] | null;
  scholarship: OportunidadeScholarship | null;
  audience: OportunidadeAudience[] | null;
};

export type PageRequest = { page: number; pageSize: number };

const openFirst = sql`case when ${oportunidadesAi.status} = 'aberta' then 0 else 1 end`;

function orderFor(status: OportunidadeStatusFilter): SQL[] {
  const byDate = [desc(oportunidadesAi.publishedAt), desc(oportunidadesAi.id)];
  return status === 'em_aberto' ? [openFirst, ...byDate] : byDate;
}

function statusCondition(status: OportunidadeStatusFilter): SQL | undefined {
  if (status === 'em_aberto') return ne(oportunidadesAi.status, 'encerrada');
  if (status === 'encerradas') return eq(oportunidadesAi.status, 'encerrada');
  return undefined;
}

function countryCondition(country: string | null): SQL | undefined {
  return country ? arrayContains(oportunidadesAi.countries, [country]) : undefined;
}

function scholarshipCondition(scholarshipOnly: boolean): SQL | undefined {
  return scholarshipOnly ? eq(oportunidadesAi.scholarship, 'sim') : undefined;
}

function filtersCondition({ status, country, scholarshipOnly }: OportunidadesFilters): SQL | undefined {
  return and(statusCondition(status), countryCondition(country), scholarshipCondition(scholarshipOnly));
}

export async function findActiveOportunidades(
  { page, pageSize }: PageRequest,
  filters: OportunidadesFilters,
): Promise<StoredOportunidade[]> {
  return db
    .select({
      id: oportunidadesAi.id,
      title: oportunidadesAi.title,
      link: oportunidadesAi.link,
      publishedAt: oportunidadesAi.publishedAt,
      deadline: oportunidadesAi.deadline,
      status: oportunidadesAi.status,
      countries: oportunidadesAi.countries,
      scholarship: oportunidadesAi.scholarship,
      audience: oportunidadesAi.audience,
    })
    .from(oportunidadesAi)
    .where(filtersCondition(filters))
    .orderBy(...orderFor(filters.status))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

export async function countActiveOportunidades(filters: OportunidadesFilters): Promise<number> {
  return db.$count(oportunidadesAi, filtersCondition(filters));
}

export async function countByStatus({
  country,
  scholarshipOnly,
}: OportunidadesFilters): Promise<Record<OportunidadeStatusFilter, number>> {
  const [counts] = await db
    .select({
      em_aberto: sql<number>`count(*) filter (where ${oportunidadesAi.status} <> 'encerrada')`.mapWith(Number),
      encerradas: sql<number>`count(*) filter (where ${oportunidadesAi.status} = 'encerrada')`.mapWith(Number),
      todas: sql<number>`count(*)`.mapWith(Number),
    })
    .from(oportunidadesAi)
    .where(and(countryCondition(country), scholarshipCondition(scholarshipOnly)));
  return counts ?? { em_aberto: 0, encerradas: 0, todas: 0 };
}

export async function countByCountry({ status, scholarshipOnly }: OportunidadesFilters): Promise<CountryCount[]> {
  const where = and(statusCondition(status), scholarshipCondition(scholarshipOnly)) ?? sql`true`;
  const result = await db.execute<{ code: string; total: number }>(sql`
    select code, count(*)::int as total
    from ${oportunidadesAi}, unnest(${oportunidadesAi.countries}) as code
    where ${where}
    group by code
    order by total desc, code
  `);
  return result.rows.map(({ code, total }) => ({ code, total }));
}
