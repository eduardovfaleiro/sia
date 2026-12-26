import { fetchOportunidade, fetchOportunidadesPage } from "./oportunidades.api";
import type { OportunidadeDetail, OportunidadeKind, OportunidadesFilters } from "./oportunidades.types";

const PAGE_SIZE = 50;
const LISTED_KINDS: OportunidadeKind[] = ["intercambio", "cursos_descontos", "eventos_premios"];

export const NO_FILTERS: Omit<OportunidadesFilters, "kind" | "status"> = {
  country: null,
  scholarshipOnly: false,
  ufscSelectionOnly: false,
  language: null,
  onlineOnly: false,
};

export async function fetchDetails(filters: OportunidadesFilters, pageSize: number): Promise<OportunidadeDetail[]> {
  const { items } = await fetchOportunidadesPage(1, filters, pageSize);
  const details = await Promise.all(items.map(({ id }) => fetchOportunidade(id)));
  return details.filter((detail) => detail !== null);
}

export async function fetchOpenDetails(): Promise<OportunidadeDetail[]> {
  const byKind = LISTED_KINDS.map((kind) => fetchDetails({ ...NO_FILTERS, kind, status: "em_aberto" }, PAGE_SIZE));
  return (await Promise.all(byKind)).flat();
}
