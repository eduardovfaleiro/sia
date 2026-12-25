import TurndownService from 'turndown';
import type { WordPressPost } from './oportunidades.source.ts';

export type CleanOportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: Date;
  modifiedAt: Date;
  contentHtml: string;
  contentText: string;
};

export function toCleanOportunidade(post: WordPressPost): CleanOportunidade {
  return {
    id: post.id,
    title: decodeHtmlEntities(post.title.rendered),
    link: post.link,
    publishedAt: parseGmtDate(post.date_gmt),
    modifiedAt: parseGmtDate(post.modified_gmt),
    contentHtml: post.content.rendered,
    contentText: toMarkdown(post.content.rendered),
  };
}

const markdown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', codeBlockStyle: 'fenced' }).remove(['script', 'style']);

function toMarkdown(html: string): string {
  return markdown.turndown(html).replace(/\u00a0/g, ' ').trim();
}

function parseGmtDate(gmtDate: string): Date {
  const date = new Date(`${gmtDate}Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`Data inválida: "${gmtDate}"`);
  return date;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
};

export function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (original, code: string) => {
    if (code[0] === '#') {
      const isHex = code[1]?.toLowerCase() === 'x';
      return String.fromCodePoint(parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10));
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? original;
  });
}
