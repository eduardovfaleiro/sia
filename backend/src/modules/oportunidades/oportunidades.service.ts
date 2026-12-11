import { buscarPostsDaTag } from './oportunidades.source.ts';
import { paraOportunidadeLimpa } from './oportunidades.transform.ts';
import type { Oportunidade } from './oportunidades.types.ts';

// Provisório: ainda busca na UFSC a cada requisição. Quando a ingestão estiver pronta,
// este service passa a ler do banco.
export async function listarOportunidades(): Promise<Oportunidade[]> {
  const { posts } = await buscarPostsDaTag();

  return posts.map(paraOportunidadeLimpa).map((o) => ({
    id: o.id,
    titulo: o.titulo,
    link: o.link,
    publicadaEm: o.publicadaEm.toISOString(),
    conteudoHtml: o.conteudoHtml,
  }));
}
