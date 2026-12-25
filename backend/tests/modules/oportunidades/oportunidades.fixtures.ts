import type { TestContext } from 'node:test';
import type { WordPressPost } from '../../../src/modules/oportunidades/oportunidades.source.ts';

export function makeWordPressPost(overrides: Partial<WordPressPost> = {}): WordPressPost {
  return {
    id: 7853,
    date_gmt: '2026-11-23T14:27:11',
    modified_gmt: '2026-11-23T14:27:19',
    link: 'https://oportunidadesinternacionais.ufsc.br/2026/11/23/alemanha-international-student-week/',
    title: { rendered: '[Alemanha] International Student Week in Ilmenau 2027' },
    content: { rendered: '<p>A TU Ilmenau abre inscrições até 1º de dezembro.</p>' },
    ...overrides,
  };
}

type FakeWordPress = {
  tags?: unknown[];
  pages?: WordPressPost[][];
  postsStatus?: number;
  reportedTotal?: number;
  sinter?: FakeSinter;
  documents?: Record<string, () => Response>;
};

type FakeSinter = {
  posts?: WordPressPost[][];
  pages?: WordPressPost[];
  postsStatus?: number;
  reportedTotal?: number;
};

export function mockWordPress(t: TestContext, { tags = [{ id: 249, slug: 'graduacao' }], pages = [[]], postsStatus = 200, reportedTotal, sinter = {}, documents = {} }: FakeWordPress) {
  const total = reportedTotal ?? pages.flat().length;

  const fakeFetch = async (input: string | URL | Request): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);

    const document = documents[url.href];
    if (document) return document();
    if (url.hostname === 'sinter.ufsc.br') return respondAsSinter(url, sinter);
    if (url.pathname.endsWith('/tags')) return Response.json(tags);

    const page = Number(url.searchParams.get('page'));
    return Response.json(pages[page - 1] ?? [], {
      status: postsStatus,
      headers: { 'X-WP-Total': String(total), 'X-WP-TotalPages': String(pages.length) },
    });
  };

  return t.mock.method(globalThis, 'fetch', fakeFetch);
}

function respondAsSinter(url: URL, { posts = [[]], pages = [], postsStatus = 200, reportedTotal }: FakeSinter): Response {
  if (url.pathname.endsWith('/pages')) {
    return Response.json(pages, { headers: { 'X-WP-Total': String(pages.length), 'X-WP-TotalPages': '1' } });
  }
  const page = Number(url.searchParams.get('page'));
  return Response.json(posts[page - 1] ?? [], {
    status: postsStatus,
    headers: {
      'X-WP-Total': String(reportedTotal ?? posts.flat().length),
      'X-WP-TotalPages': String(posts.length),
    },
  });
}

export function makePdf(line: string): Buffer {
  const content = `BT /F1 12 Tf 72 720 Td (${line}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

export const pdfReply = (line: string) => () => new Response(new Uint8Array(makePdf(line)));
