import type { OportunidadesFilters } from "./oportunidades.types";

type SearchParamValue = string | string[] | undefined;
type SearchParams = Record<string, SearchParamValue>;

export const DEFAULT_FILTERS: OportunidadesFilters = { country: null };

function first(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parsePage(params: SearchParams): number {
  const raw = first(params.pagina);
  if (raw === undefined || !/^\d+$/.test(raw)) return 1;

  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export function parseFilters(params: SearchParams): OportunidadesFilters {
  const country = first(params.pais);
  return { country: country !== undefined && /^[A-Z]{2}$/.test(country) ? country : null };
}

export function hasActiveFilters(filters: OportunidadesFilters): boolean {
  return filters.country !== DEFAULT_FILTERS.country;
}

export function hrefFor(filters: OportunidadesFilters, page = 1): string {
  const query = new URLSearchParams();
  if (filters.country) query.set("pais", filters.country);
  if (page > 1) query.set("pagina", String(page));
  return query.size > 0 ? `/?${query}` : "/";
}

export function apiQuery(filters: OportunidadesFilters): URLSearchParams {
  const query = new URLSearchParams();
  if (filters.country) query.set("pais", filters.country);
  return query;
}
