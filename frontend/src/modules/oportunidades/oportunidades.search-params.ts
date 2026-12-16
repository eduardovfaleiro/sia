import type { OportunidadeStatusFilter, OportunidadesFilters } from "./oportunidades.types";

type SearchParamValue = string | string[] | undefined;
type SearchParams = Record<string, SearchParamValue>;

export const DEFAULT_FILTERS: OportunidadesFilters = { status: "em_aberto", country: null, scholarshipOnly: false };

const STATUS_FILTERS: readonly OportunidadeStatusFilter[] = ["em_aberto", "encerradas", "todas"];

function first(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isStatusFilter(value: string | undefined): value is OportunidadeStatusFilter {
  return value !== undefined && (STATUS_FILTERS as readonly string[]).includes(value);
}

export function parsePage(params: SearchParams): number {
  const raw = first(params.pagina);
  if (raw === undefined || !/^\d+$/.test(raw)) return 1;

  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export function parseFilters(params: SearchParams): OportunidadesFilters {
  const status = first(params.situacao);
  const country = first(params.pais);
  return {
    status: isStatusFilter(status) ? status : DEFAULT_FILTERS.status,
    country: country !== undefined && /^[A-Z]{2}$/.test(country) ? country : null,
    scholarshipOnly: first(params.bolsa) === "sim",
  };
}

export function hasActiveFilters(filters: OportunidadesFilters): boolean {
  return (
    filters.status !== DEFAULT_FILTERS.status ||
    filters.country !== DEFAULT_FILTERS.country ||
    filters.scholarshipOnly !== DEFAULT_FILTERS.scholarshipOnly
  );
}

export function hrefFor(filters: OportunidadesFilters, page = 1): string {
  const query = new URLSearchParams();
  if (filters.status !== DEFAULT_FILTERS.status) query.set("situacao", filters.status);
  if (filters.country) query.set("pais", filters.country);
  if (filters.scholarshipOnly) query.set("bolsa", "sim");
  if (page > 1) query.set("pagina", String(page));
  return query.size > 0 ? `/?${query}` : "/";
}

export function apiQuery(filters: OportunidadesFilters): URLSearchParams {
  const query = new URLSearchParams({ situacao: filters.status });
  if (filters.country) query.set("pais", filters.country);
  if (filters.scholarshipOnly) query.set("bolsa", "sim");
  return query;
}
