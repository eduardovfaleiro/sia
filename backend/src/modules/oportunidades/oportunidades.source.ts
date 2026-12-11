import type { Oportunidade } from './oportunidades.types.ts';

/**
 * Busca as oportunidades na API REST do WordPress da UFSC.
 * Só este arquivo sabe de onde os dados vêm e em que formato chegam:
 * se a fonte mudar, só ele muda.
 */

const BASE_URL = 'https://oportunidadesinternacionais.ufsc.br/wp-json/wp/v2';
const TAG_SLUG = 'graduacao';
const POR_PAGINA = 100; // máximo aceito pelo WordPress
const TIMEOUT_MS = 15_000;

// Formato da API do WordPress (só os campos usados).
// O site roda WordPress 4.7, que ignora o parâmetro `_fields`: a resposta vem completa.
type WordPressTag = { id: number; slug: string };

type WordPressPost = {
  id: number;
  date_gmt: string; // "2026-11-23T14:27:11", em UTC mas sem o "Z"
  link: string;
  title: { rendered: string };
  content: { rendered: string };
};

export async function buscarOportunidades(): Promise<Oportunidade[]> {
  const tagId = await buscarIdDaTag(TAG_SLUG);

  // A primeira página informa quantas existem; as demais são buscadas em paralelo.
  const primeira = await buscarPaginaDePosts(tagId, 1);
  const demais = await Promise.all(
    range(2, primeira.totalPaginas).map((pagina) => buscarPaginaDePosts(tagId, pagina)),
  );

  return [primeira, ...demais].flatMap((p) => p.posts).map(paraOportunidade);
}

async function buscarIdDaTag(slug: string): Promise<number> {
  const res = await get(`${BASE_URL}/tags?slug=${encodeURIComponent(slug)}`);
  const tags = (await res.json()) as WordPressTag[];

  const tag = tags[0];
  if (!tag) throw new Error(`Tag "${slug}" não encontrada no WordPress da UFSC`);
  return tag.id;
}

async function buscarPaginaDePosts(tagId: number, pagina: number) {
  const res = await get(`${BASE_URL}/posts?tags=${tagId}&per_page=${POR_PAGINA}&page=${pagina}`);

  return {
    posts: (await res.json()) as WordPressPost[],
    totalPaginas: Number(res.headers.get('X-WP-TotalPages') ?? 1),
  };
}

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`WordPress da UFSC respondeu HTTP ${res.status} em ${url}`);
  return res;
}

function paraOportunidade(post: WordPressPost): Oportunidade {
  return {
    id: post.id,
    titulo: decodificarEntidades(post.title.rendered),
    link: post.link,
    publicadaEm: `${post.date_gmt}Z`,
    conteudoHtml: post.content.rendered,
  };
}

const ENTIDADES_NOMEADAS: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
};

/** Converte entidades HTML ("&#8211;", "&#x2013;", "&amp;") nos caracteres reais. */
function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (original, codigo: string) => {
    if (codigo[0] === '#') {
      const hex = codigo[1]?.toLowerCase() === 'x';
      return String.fromCodePoint(parseInt(codigo.slice(hex ? 2 : 1), hex ? 16 : 10));
    }
    return ENTIDADES_NOMEADAS[codigo.toLowerCase()] ?? original;
  });
}

/** range(2, 5) → [2, 3, 4, 5] */
function range(inicio: number, fim: number): number[] {
  return Array.from({ length: Math.max(0, fim - inicio + 1) }, (_, i) => inicio + i);
}
