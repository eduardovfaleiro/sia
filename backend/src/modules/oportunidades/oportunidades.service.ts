import { fetchTagPosts } from './oportunidades.source.ts';
import { toCleanOportunidade } from './oportunidades.transform.ts';
import type { Oportunidade } from './oportunidades.types.ts';

// Provisório: ainda busca na UFSC a cada requisição. Quando a ingestão estiver pronta,
// este service passa a ler do banco.
export async function listOportunidades(): Promise<Oportunidade[]> {
  const { posts } = await fetchTagPosts();

  return posts.map(toCleanOportunidade).map((o) => ({
    id: o.id,
    title: o.title,
    link: o.link,
    publishedAt: o.publishedAt.toISOString(),
    contentHtml: o.contentHtml,
  }));
}
