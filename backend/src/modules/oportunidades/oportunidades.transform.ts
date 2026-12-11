import type { WordPressPost } from './oportunidades.source.ts';

/**
 * Transformação (o "T" do ETL): converte um post cru do WordPress numa oportunidade limpa.
 * Funções puras: sem rede e sem banco, só recebem um dado e devolvem outro.
 */

/** Uma oportunidade já limpa, no formato da tabela `oportunidades`. */
export type OportunidadeLimpa = {
  id: number;
  titulo: string;
  link: string;
  publicadaEm: Date;
  modificadaEm: Date;
  conteudoHtml: string;
};

export function paraOportunidadeLimpa(post: WordPressPost): OportunidadeLimpa {
  return {
    id: post.id,
    titulo: decodificarEntidades(post.title.rendered),
    link: post.link,
    publicadaEm: dataUtc(post.date_gmt),
    modificadaEm: dataUtc(post.modified_gmt),
    conteudoHtml: post.content.rendered,
  };
}

/** O WordPress manda "2026-11-23T14:27:11" em UTC, mas sem o "Z" que diz isso. */
function dataUtc(dataGmt: string): Date {
  return new Date(`${dataGmt}Z`);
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
