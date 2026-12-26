import { fetchFilterOptions, fetchOportunidade, fetchOportunidadesPage } from "./oportunidades.api";
import type {
  OportunidadeDetail,
  OportunidadeKind,
  OportunidadeStatusFilter,
  OportunidadesFilters,
} from "./oportunidades.types";

const PAGE_SIZE = 50;
const LISTED_KINDS: OportunidadeKind[] = ["intercambio", "cursos_descontos", "eventos_premios", "auxilios"];

export const NO_FILTERS: Omit<OportunidadesFilters, "kind" | "status"> = {
  country: null,
  scholarshipOnly: false,
  ufscSelectionOnly: false,
  language: null,
  onlineOnly: false,
};

export async function fetchListedKinds(status: OportunidadeStatusFilter): Promise<OportunidadeKind[]> {
  const { kinds } = await fetchFilterOptions({ ...NO_FILTERS, kind: "tudo", status });
  return LISTED_KINDS.filter((kind) => (kinds[kind] ?? 0) > 0);
}

export async function fetchDetails(filters: OportunidadesFilters, pageSize: number): Promise<OportunidadeDetail[]> {
  const { items } = await fetchOportunidadesPage(1, filters, pageSize);
  const details = await Promise.all(items.map(({ id }) => fetchOportunidade(id)));
  return details.filter((detail) => detail !== null);
}

export async function fetchOpenDetails(): Promise<OportunidadeDetail[]> {
  const kinds = await fetchListedKinds("em_aberto");
  const byKind = kinds.map((kind) => fetchDetails({ ...NO_FILTERS, kind, status: "em_aberto" }, PAGE_SIZE));
  return (await Promise.all(byKind)).flat();
}
