import { kindFilterLabels, languageLabels, statusFilterLabels } from "./oportunidades.labels";
import type {
  OportunidadeKindFilter,
  OportunidadeLanguage,
  OportunidadeStatusFilter,
  OportunidadesFilters,
} from "./oportunidades.types";

type SearchParamValue = string | string[] | undefined;
type SearchParams = Record<string, SearchParamValue>;

export type FilterName = "country" | "scholarshipOnly" | "ufscSelectionOnly" | "language" | "onlineOnly";

export const KINDS = Object.keys(kindFilterLabels) as OportunidadeKindFilter[];

export const STATUS_FILTERS = Object.keys(statusFilterLabels) as OportunidadeStatusFilter[];

export const KIND_FILTERS: Record<OportunidadeKindFilter, readonly FilterName[]> = {
  tudo: ["country", "scholarshipOnly", "ufscSelectionOnly"],
  intercambio: ["country", "scholarshipOnly", "ufscSelectionOnly"],
  cursos_descontos: ["language"],
  eventos_premios: ["country", "onlineOnly"],
  auxilios: [],
  nao_processadas: [],
};

const DEFAULT_KIND: OportunidadeKindFilter = "tudo";

const DEFAULT_STATUS: OportunidadeStatusFilter = "em_aberto";

function first(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function oneOf<T extends string>(values: readonly T[], value: string | undefined): T | null {
  return values.find((candidate) => candidate === value) ?? null;
}

export function parsePage(params: SearchParams): number {
  const raw = first(params.pagina);
  if (raw === undefined || !/^\d+$/.test(raw)) return 1;

  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export function filtersForKind(filters: OportunidadesFilters, kind: OportunidadeKindFilter): OportunidadesFilters {
  const has = (name: FilterName) => KIND_FILTERS[kind].includes(name);
  return {
    kind,
    status: filters.status,
    country: has("country") ? filters.country : null,
    scholarshipOnly: has("scholarshipOnly") && filters.scholarshipOnly,
    ufscSelectionOnly: has("ufscSelectionOnly") && filters.ufscSelectionOnly,
    language: has("language") ? filters.language : null,
    onlineOnly: has("onlineOnly") && filters.onlineOnly,
  };
}

export function parseFilters(params: SearchParams): OportunidadesFilters {
  const country = first(params.pais);
  const kind = oneOf(KINDS, first(params.tipo)) ?? DEFAULT_KIND;
  const languages = Object.keys(languageLabels) as OportunidadeLanguage[];

  return filtersForKind(
    {
      kind,
      status: oneOf(STATUS_FILTERS, first(params.situacao)) ?? DEFAULT_STATUS,
      country: country !== undefined && /^[A-Z]{2}$/.test(country) ? country : null,
      scholarshipOnly: first(params.bolsa) === "sim",
      ufscSelectionOnly: first(params.selecao_ufsc) === "sim",
      language: oneOf(languages, first(params.idioma)),
      onlineOnly: first(params.online) === "sim",
    },
    kind,
  );
}

export function clearFilters(filters: OportunidadesFilters): OportunidadesFilters {
  return {
    kind: filters.kind,
    status: DEFAULT_STATUS,
    country: null,
    scholarshipOnly: false,
    ufscSelectionOnly: false,
    language: null,
    onlineOnly: false,
  };
}

export function hasNarrowingFilters(filters: OportunidadesFilters): boolean {
  return (
    filters.country !== null ||
    filters.scholarshipOnly ||
    filters.ufscSelectionOnly ||
    filters.language !== null ||
    filters.onlineOnly
  );
}

export function hasActiveFilters(filters: OportunidadesFilters): boolean {
  return filters.status !== DEFAULT_STATUS || hasNarrowingFilters(filters);
}

function narrowingQuery(filters: OportunidadesFilters, query: URLSearchParams): URLSearchParams {
  if (filters.country) query.set("pais", filters.country);
  if (filters.scholarshipOnly) query.set("bolsa", "sim");
  if (filters.ufscSelectionOnly) query.set("selecao_ufsc", "sim");
  if (filters.language) query.set("idioma", filters.language);
  if (filters.onlineOnly) query.set("online", "sim");
  return query;
}

export function hrefFor(filters: OportunidadesFilters, page = 1): string {
  const query = new URLSearchParams();
  if (filters.kind !== DEFAULT_KIND) query.set("tipo", filters.kind);
  if (filters.status !== DEFAULT_STATUS) query.set("situacao", filters.status);
  narrowingQuery(filters, query);
  if (page > 1) query.set("pagina", String(page));
  return query.size > 0 ? `/?${query}` : "/";
}

export function hrefForKind(kind: OportunidadeKindFilter): string {
  return kind === DEFAULT_KIND ? "/" : `/?tipo=${kind}`;
}

export function apiQuery(filters: OportunidadesFilters): URLSearchParams {
  return narrowingQuery(filters, new URLSearchParams({ tipo: filters.kind, situacao: filters.status }));
}
