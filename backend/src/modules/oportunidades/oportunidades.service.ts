import { findActiveOportunidades } from './oportunidades.repository.ts';
import type { Oportunidade } from './oportunidades.types.ts';

export async function listOportunidades(): Promise<Oportunidade[]> {
  const stored = await findActiveOportunidades();

  return stored.map((o) => ({
    id: o.id,
    title: o.title,
    link: o.link,
    publishedAt: o.publishedAt.toISOString(),
    contentHtml: o.contentHtml,
  }));
}
