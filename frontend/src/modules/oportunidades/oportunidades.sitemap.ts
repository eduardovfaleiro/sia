import { cacheLife } from "next/cache";
import { fetchOportunidadesPage } from "./oportunidades.api";
import { fetchListedKinds } from "./oportunidades.open";
import type { OportunidadeKind, OportunidadesFilters } from "./oportunidades.types";

const PAGE_SIZE = 50;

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

  const kinds = await fetchListedKinds("todas");
  return (await Promise.all(kinds.map(listKindPaths))).flat();
}
