import {
  countActiveOportunidades,
  countByCountry,
  countByStatus,
  findActiveOportunidades,
  type PageRequest,
} from './oportunidades.repository.ts';
import type { OportunidadesFilterOptions, OportunidadesFilters, OportunidadesPage } from './oportunidades.types.ts';

export async function listOportunidades(
  { page, pageSize }: PageRequest,
  filters: OportunidadesFilters,
): Promise<OportunidadesPage> {
  const [stored, total] = await Promise.all([
    findActiveOportunidades({ page, pageSize }, filters),
    countActiveOportunidades(filters),
  ]);

  return {
    items: stored.map((o) => ({
      id: o.id,
      title: o.title,
      link: o.link,
      publishedAt: o.publishedAt,
      deadline: o.deadline,
      status: o.status,
      countries: o.countries ?? [],
      scholarship: o.scholarship,
      audience: o.audience ?? [],
    })),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  };
}

export async function listFilterOptions(filters: OportunidadesFilters): Promise<OportunidadesFilterOptions> {
  const [statuses, countries] = await Promise.all([countByStatus(filters), countByCountry(filters)]);
  return { statuses, countries };
}
