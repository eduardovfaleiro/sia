import { cache } from "react";
import { apiUrl } from "@/shared/config";
import { apiQuery } from "./oportunidades.search-params";
import type {
  OportunidadeDetail,
  OportunidadesFilterOptions,
  OportunidadesFilters,
  OportunidadesPage,
} from "./oportunidades.types";

export const PAGE_SIZE = 20;

const REQUEST_TIMEOUT_MS = 10_000;

export function requestApi(path: string): Promise<Response> {
  return fetch(`${apiUrl()}${path}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

async function readJson<T>(path: string, res: Response): Promise<T> {
  if (!res.ok) {
    throw new Error(`Falha ao buscar ${path} (HTTP ${res.status})`);
  }

  return res.json();
}

async function fetchJson<T>(path: string, query: URLSearchParams): Promise<T> {
  return readJson(path, await requestApi(`${path}?${query}`));
}

export function fetchOportunidadesPage(
  page: number,
  filters: OportunidadesFilters,
  pageSize = PAGE_SIZE,
): Promise<OportunidadesPage> {
  const query = apiQuery(filters);
  query.set("page", String(page));
  query.set("pageSize", String(pageSize));
  return fetchJson("/oportunidades", query);
}

export function fetchFilterOptions(filters: OportunidadesFilters): Promise<OportunidadesFilterOptions> {
  return fetchJson("/oportunidades/filtros", apiQuery(filters));
}

export const fetchOportunidade = cache(async (id: number): Promise<OportunidadeDetail | null> => {
  const path = `/oportunidades/${id}`;
  const res = await requestApi(path);
  return res.status === 404 ? null : readJson(path, res);
});
