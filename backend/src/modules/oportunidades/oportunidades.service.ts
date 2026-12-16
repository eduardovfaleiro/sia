import { countActiveOportunidades, findActiveOportunidades, type PageRequest } from './oportunidades.repository.ts';
import type { OportunidadesPage } from './oportunidades.types.ts';

export async function listOportunidades({ page, pageSize }: PageRequest): Promise<OportunidadesPage> {
  const [stored, total] = await Promise.all([findActiveOportunidades({ page, pageSize }), countActiveOportunidades()]);

  return {
    items: stored.map((o) => ({
      id: o.id,
      title: o.title,
      link: o.link,
      publishedAt: o.publishedAt.toISOString(),
      contentHtml: o.contentHtml,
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
