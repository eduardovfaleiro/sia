import type { Oportunidade } from './oportunidades.types.ts';

const BASE_URL = 'https://oportunidadesinternacionais.ufsc.br/wp-json/wp/v2';
const TAG_SLUG = 'graduacao';

/**
 * Busca as oportunidades na API do WordPress da UFSC.
 * Só este arquivo sabe de onde os dados vêm: se a fonte mudar, só ele muda.
 *
 * Passos:
 * 1. Descobrir o id da tag: GET `${BASE_URL}/tags?slug=${TAG_SLUG}` → [{ id, ... }]
 * 2. Buscar os posts:       GET `${BASE_URL}/posts?tags=<id>&per_page=100&page=<n>&_fields=id,date,link,title,content`
 *    - O total de páginas vem no header `X-WP-TotalPages`.
 * 3. Mapear cada post para `Oportunidade`:
 *    id → id, title.rendered → titulo, link → link, date → publicadaEm, content.rendered → conteudoHtml
 *    (o título vem com entidades HTML, ex.: "&#8211;", que precisam ser decodificadas)
 */
export async function buscarOportunidades(): Promise<Oportunidade[]> {
  throw new Error('buscarOportunidades ainda não foi implementada');
}
