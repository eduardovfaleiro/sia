import { cacheLife } from "next/cache";
import { fetchOportunidadesPage } from "./oportunidades.api";
import type { OportunidadeKind, OportunidadesFilters } from "./oportunidades.types";

const PAGE_SIZE = 50;
const KINDS: OportunidadeKind[] = ["intercambio", "cursos_descontos", "eventos_premios"];

export type OportunidadePath = { path: string; publishedAt: string };

async function listKindPaths(kind: OportunidadeKind): Promise<OportunidadePath[]> {
  const filters: OportunidadesFilters = {
    kind,
    status: "todas",
    country: null,
    scholarshipOnly: false,
    ufscSelectionOnly: false,
    language: null,
    onlineOnly: false,
  };
  const paths: OportunidadePath[] = [];
  for (let page = 1, totalPages = 1; page <= totalPages; page++) {
    const result = await fetchOportunidadesPage(page, filters, PAGE_SIZE);
    totalPages = result.totalPages;
    paths.push(...result.items.map(({ id, publishedAt }) => ({ path: `/oportunidades/${id}`, publishedAt })));
  }
  return paths;
}

export async function listOportunidadePaths(): Promise<OportunidadePath[]> {
  "use cache";
  cacheLife("days");

  return (await Promise.all(KINDS.map(listKindPaths))).flat();
}
