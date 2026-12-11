import type { WordPressPost } from './oportunidades.source.ts';

/**
 * Transformação (o "T" do ETL): converte um post cru do WordPress numa oportunidade limpa.
 * Funções puras: sem rede e sem banco, só recebem um dado e devolvem outro.
 */

/** Uma oportunidade já limpa, no formato da tabela `oportunidades`. */
export type CleanOportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: Date;
  modifiedAt: Date;
  contentHtml: string;
};

export function toCleanOportunidade(post: WordPressPost): CleanOportunidade {
  return {
    id: post.id,
    title: decodeHtmlEntities(post.title.rendered),
    link: post.link,
    publishedAt: parseGmtDate(post.date_gmt),
    modifiedAt: parseGmtDate(post.modified_gmt),
    contentHtml: post.content.rendered,
  };
}

/** O WordPress manda "2026-11-23T14:27:11" em UTC, mas sem o "Z" que diz isso. */
function parseGmtDate(gmtDate: string): Date {
  return new Date(`${gmtDate}Z`);
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
};

/** Converte entidades HTML ("&#8211;", "&#x2013;", "&amp;") nos caracteres reais. */
function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (original, code: string) => {
    if (code[0] === '#') {
      const isHex = code[1]?.toLowerCase() === 'x';
      return String.fromCodePoint(parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10));
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? original;
  });
}
