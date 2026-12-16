import { apiUrl } from "@/shared/config";
import { apiQuery } from "./oportunidades.search-params";
import type { OportunidadesFilterOptions, OportunidadesFilters, OportunidadesPage } from "./oportunidades.types";

export const PAGE_SIZE = 20;

const REQUEST_TIMEOUT_MS = 10_000;

async function fetchJson<T>(path: string, query: URLSearchParams): Promise<T> {
  const res = await fetch(`${apiUrl()}${path}?${query}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });

  if (!res.ok) {
    throw new Error(`Falha ao buscar ${path} (HTTP ${res.status})`);
  }

  return res.json();
}

export function fetchOportunidadesPage(page: number, filters: OportunidadesFilters): Promise<OportunidadesPage> {
  const query = apiQuery(filters);
  query.set("page", String(page));
  query.set("pageSize", String(PAGE_SIZE));
  return fetchJson("/oportunidades", query);
}

export function fetchFilterOptions(filters: OportunidadesFilters): Promise<OportunidadesFilterOptions> {
  return fetchJson("/oportunidades/filtros", apiQuery(filters));
}
