import { brasiliaToday, buildCalendar } from './oportunidades.calendar.ts';
import { pickPreviousEditions } from './oportunidades.editions.ts';
import { estimateOpenings } from './oportunidades.openings.ts';
import {
  countActiveOportunidades,
  countByCountry,
  countByLanguage,
  countOptions,
  findActiveOportunidades,
  findEditions,
  findOpenDeadlines,
  findOportunidadeById,
  type PageRequest,
  type StoredOportunidade,
} from './oportunidades.repository.ts';
import type { OpportunitySource } from './oportunidades.schema.ts';
import type {
  CalendarFilters,
  Oportunidade,
  OportunidadeDetail,
  OportunidadeSource,
  OportunidadesFilterOptions,
  OportunidadesFilters,
  OportunidadesPage,
} from './oportunidades.types.ts';

function toOportunidade(stored: StoredOportunidade): Oportunidade {
  return {
    id: stored.id,
    title: stored.title,
    kind: stored.kind,
    summary: stored.summary,
    publishedAt: stored.publishedAt,
    opensAt: stored.opensAt,
    deadline: stored.deadline,
    status: stored.status,
    countries: stored.countries ?? [],
    scholarship: stored.scholarship,
    audience: stored.audience ?? [],
    ufscSelection: stored.ufscSelection ?? false,
    languages: stored.languages ?? [],
    online: stored.online ?? false,
  };
}

function toSource({ tipo, titulo, url, texto_disponivel }: OpportunitySource): OportunidadeSource {
  return { kind: tipo, title: titulo, url, textAvailable: texto_disponivel };
}

export async function listOportunidades(
  { page, pageSize }: PageRequest,
  filters: OportunidadesFilters,
): Promise<OportunidadesPage> {
  const [stored, total] = await Promise.all([
    findActiveOportunidades({ page, pageSize }, filters),
    countActiveOportunidades(filters),
  ]);

  return {
    items: stored.map(toOportunidade),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function getOportunidade(id: number): Promise<OportunidadeDetail | null> {
  const stored = await findOportunidadeById(id);
  if (!stored) return null;

  const editions = stored.program ? await findEditions(stored.program) : [];

  return {
    ...toOportunidade(stored),
    link: stored.link,
    benefits: stored.benefits ?? [],
    eligibility: stored.eligibility,
    eligibleCourses: stored.eligibleCourses ?? [],
    steps: stored.steps ?? [],
    vacancies: stored.vacancies,
    contact: stored.contact,
    applyUrl: stored.applyUrl,
    deadlineEvidence: stored.deadlineEvidence,
    sources: stored.sources.map(toSource),
    previousEditions: pickPreviousEditions(stored, editions).map(({ id, title, opensAt, deadline }) => ({
      id,
      title,
      opensAt,
      deadline,
    })),
    usualOpenings: estimateOpenings(editions, brasiliaToday(new Date())),
  };
}

export async function getDeadlinesCalendar(filters: CalendarFilters): Promise<string> {
  return buildCalendar(await findOpenDeadlines(filters), new Date());
}

export async function getOportunidadeCalendar(id: number): Promise<string | null> {
  const found = await findOpenDeadlines({ id });
  return found.length > 0 ? buildCalendar(found, new Date()) : null;
}

export async function listFilterOptions(filters: OportunidadesFilters): Promise<OportunidadesFilterOptions> {
  const [totals, countries, languages] = await Promise.all([
    countOptions(filters),
    countByCountry(filters),
    countByLanguage(filters),
  ]);
  return { ...totals, countries, languages };
}
