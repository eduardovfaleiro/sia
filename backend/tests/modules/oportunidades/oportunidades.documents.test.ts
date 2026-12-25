import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, test, type TestContext } from 'node:test';
import {
  findDocumentLinks,
  isResultPost,
  readDocument,
} from '../../../src/modules/oportunidades/oportunidades.documents.ts';
import { settleWithFakeClock } from '../../support/fake-clock.ts';

const PDF_URL = 'https://sinter.ufsc.br/files/Edital.pdf';

const link = (href: string, text = 'Edital') => `<a href="${href}">${text}</a>`;
const urls = (html: string) => findDocumentLinks(html).map((document) => document.url);

type PdfOptions = { encrypted?: boolean };

function makePdf(pages: string[][], { encrypted = false }: PdfOptions = {}): Buffer {
  const fontId = 3 + pages.length * 2;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(' ')}] >>`,
    ...pages.flatMap((lines, i) => {
      const content = lines.length
        ? `BT /F1 12 Tf 72 720 Td ${lines.map((line) => `(${line}) Tj 0 -16 Td`).join(' ')} ET`
        : '10 10 100 100 re f';
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ];
    }),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  if (encrypted) {
    const key = '0'.repeat(64);
    objects.push(`<< /Filter /Standard /V 1 /R 2 /O <${key}> /U <${key}> /P -4 >>`);
  }

  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const encryption = encrypted ? `/Encrypt ${objects.length} 0 R /ID [<00> <00>]` : '';
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${encryption} >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

function mockFetch(t: TestContext, ...replies: Array<() => Response>) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  t.mock.method(console, 'warn', () => {});
  let call = 0;
  return t.mock.method(globalThis, 'fetch', async () => replies[Math.min(call++, replies.length - 1)]!());
}

const file = (bytes: Buffer, contentType = 'application/octet-stream') => () =>
  new Response(new Uint8Array(bytes), { headers: { 'Content-Type': contentType } });
const status = (code: number, headers?: Record<string, string>) => () => new Response(null, { status: code, headers });
const redirect = (to: string) => status(303, { Location: to });
const requested = (fetchMock: ReturnType<typeof mockFetch>) =>
  fetchMock.mock.calls.map((call) => String(call.arguments[0]));

describe('findDocumentLinks', () => {
  test('encontra PDFs da UFSC, arquivos.ufsc.br e Drive, com o texto do link limpo', () => {
    const html = [
      link('https://sinter.paginas.ufsc.br/files/Edital.PDF', ' <strong>Edital</strong>\n n&#186; 2 &#8211; <em>UHK</em>&nbsp;'),
      link('https://arquivos.ufsc.br/f/abc123/', 'Anexo'),
      link('https://drive.google.com/file/d/1a_B-c/view?usp=sharing', 'Formulário'),
    ].join('');

    assert.deepEqual(findDocumentLinks(html), [
      { url: 'https://sinter.paginas.ufsc.br/files/Edital.PDF', title: 'Edital nº 2 – UHK' },
      { url: 'https://arquivos.ufsc.br/f/abc123/', title: 'Anexo' },
      { url: 'https://drive.google.com/file/d/1a_B-c/view', title: 'Formulário' },
    ]);
  });

  test('o mesmo arquivo escrito de formas diferentes aparece uma vez', () => {
    const html = [
      link('http://sinter.ufsc.br/files/a.pdf#page=2', ''),
      link('https://sinter.ufsc.br/files/a.pdf', 'Edital'),
      link('https://arquivos.ufsc.br/f/abc/?dl=1'),
      link('https://arquivos.ufsc.br/f/abc'),
      link('https://drive.google.com/file/d/X1/view?usp=sharing'),
      link('https://drive.google.com/file/d/X1/view?usp=drive_link&amp;t=1'),
    ].join('');

    assert.deepEqual(urls(html), [
      'https://sinter.ufsc.br/files/a.pdf',
      'https://arquivos.ufsc.br/f/abc/',
      'https://drive.google.com/file/d/X1/view',
    ]);
    assert.equal(findDocumentLinks(html)[0]?.title, 'Edital');
  });

  test('decodifica entidades no endereço', () => {
    assert.deepEqual(urls(link('https://sinter.ufsc.br/a.pdf?x=1&amp;y=2')), ['https://sinter.ufsc.br/a.pdf?x=1&y=2']);
  });

  test('ignora outros hosts, páginas comuns e endereços disfarçados', () => {
    const html = [
      'https://www.gov.br/edital.pdf',
      'https://ufsc.br.exemplo.com/edital.pdf',
      'https://falsaufsc.br/edital.pdf',
      'https://sinter.ufsc.br@exemplo.com/edital.pdf',
      'https://sinter.ufsc.br:8080/edital.pdf',
      'https://sinter.ufsc.br/elap/',
      'https://arquivos.ufsc.br/d/abc/',
      'https://drive.google.com/drive/folders/abc',
      'https://docs.google.com/forms/d/e/abc/viewform',
      'ftp://sinter.ufsc.br/edital.pdf',
      '/files/relativo.pdf',
      'mailto:sinter@contato.ufsc.br',
    ]
      .map((href) => link(href))
      .join('');

    assert.deepEqual(findDocumentLinks(html), []);
  });
});

describe('isResultPost', () => {
  for (const title of [
    'Resultado Final Processo Seletivo UHK 2026.2',
    'Programa Escala Docente 2027 – [Resultado Preliminar]',
    'Resultados do Edital – 07/SINTER/2026',
    'Homologação das inscrições – Processo seletivo de estagiários da SINTER/UFSC',
    'Estão homologadas as candidaturas para o Edital nº 8/2025/SINTER',
    'Lista de classificados do Programa Outgoing',
    'Classificação final – Escala Grado',
    'Informação aos/às selecionados/as para os cursos de Inglês',
    'Estudantes contempladas com a bolsa ELAP',
    'Lista de aprovados no PEC-PG',
    'Retificação do Resultado Final – Escala Docente',
  ]) {
    test(`é resultado: ${title}`, () => assert.equal(isResultPost(title), true));
  }

  for (const title of [
    'Retificação Edital n° 1 SINTER 2026 (Programa UHK) – Alteração do Cronograma de Resultados',
    'Programa Escala Docente AUGM 2026 – Adiamento do Cronograma de Resultados',
    'UFSC abre inscrições para processo seletivo voltado a pessoas refugiadas',
    'Inscrições abertas para o Programa UFSC – UHK 2027.1 com bolsa de estudo',
    'Programa Escala Estudiantes de Grado 2025.1 – Adiamento da Divulgação dos resultados',
    'Classificação da UFSC no World University Rankings 2026',
    'Política de Internacionalização da UFSC é aprovada por unanimidade',
  ]) {
    test(`não é resultado: ${title}`, () => assert.equal(isResultPost(title), false));
  }
});

describe('readDocument', () => {
  test('extrai o texto com linhas, páginas separadas e o hash dos bytes', async (t) => {
    const bytes = makePdf([['EDITAL de interc\u00e2mbio', 'Inscri\u00e7\u00f5es abertas'], ['ANEXO 1']]);
    mockFetch(t, file(bytes));

    assert.deepEqual(await readDocument(PDF_URL), {
      status: 'disponivel',
      text: 'EDITAL de intercâmbio\nInscrições abertas\n\nANEXO 1',
      hash: createHash('sha256').update(bytes).digest('hex'),
    });
  });

  for (const [url, downloadUrl] of [
    ['https://drive.google.com/file/d/X1/view', 'https://drive.google.com/uc?export=download&id=X1'],
    ['https://arquivos.ufsc.br/f/abc/', 'https://arquivos.ufsc.br/f/abc/?dl=1'],
  ] as const) {
    test(`baixa ${url} pelo endereço de download`, async (t) => {
      const fetchMock = mockFetch(t, file(makePdf([['texto']])));

      await readDocument(url);

      assert.deepEqual(requested(fetchMock), [downloadUrl]);
    });
  }

  test('segue o redirecionamento do Drive para drive.usercontent.google.com', async (t) => {
    mockFetch(t, redirect('https://drive.usercontent.google.com/download?id=X1'), file(makePdf([['texto']])));

    const reading = await readDocument('https://drive.google.com/file/d/X1/view');

    assert.equal(reading.status, 'disponivel');
  });

  const unavailable: Array<[string, () => Response, RegExp]> = [
    ['404', status(404), /HTTP 404/],
    ['403', status(403), /HTTP 403/],
    ['410', status(410), /HTTP 410/],
    ['página HTML com 200', file(Buffer.from('<html>peça acesso</html>'), 'text/html'), /não é um PDF/],
    ['PDF com senha', file(makePdf([['segredo']], { encrypted: true })), /senha/],
    ['PDF corrompido', file(Buffer.from('%PDF-1.7\nlixo')), /corrompido/],
    ['PDF só de imagem', file(makePdf([[]])), /sem texto/],
    ['redirecionamento para fora', redirect('https://accounts.google.com/login'), /redirecion/],
    ['arquivo grande demais', file(Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(20 * 1024 * 1024)])), /20 MB/],
  ];
  for (const [name, reply, reason] of unavailable) {
    test(`fica indisponível, sem repetir: ${name}`, async (t) => {
      const fetchMock = mockFetch(t, reply);

      const reading = await settleWithFakeClock(t, readDocument(PDF_URL));

      assert.equal(reading.status, 'indisponivel');
      assert.match(reading.status === 'indisponivel' ? reading.reason : '', reason);
      assert.equal(fetchMock.mock.callCount(), 1);
    });
  }

  test('para de baixar quando passa de 20 MB', async (t) => {
    let pulled = 0;
    const megabyte = new Uint8Array(1024 * 1024).fill(32);
    const endless = () =>
      new Response(
        new ReadableStream({
          pull: (controller) => {
            pulled++;
            controller.enqueue(megabyte);
          },
        }),
      );
    mockFetch(t, endless);

    const reading = await readDocument(PDF_URL);

    assert.equal(reading.status, 'indisponivel');
    assert.ok(pulled < 25);
  });

  test('não pede endereço fora dos hosts aceitos', async (t) => {
    const fetchMock = mockFetch(t, status(200));

    const reading = await readDocument('http://169.254.169.254/a.pdf');

    assert.equal(reading.status, 'indisponivel');
    assert.equal(fetchMock.mock.callCount(), 0);
  });

  const transient: Array<[string, () => Response, RegExp]> = [
    ['500', status(500), /HTTP 500/],
    ['429', status(429), /HTTP 429/],
    [
      'rede',
      () => {
        throw new TypeError('fetch failed');
      },
      /fetch failed/,
    ],
  ];
  for (const [name, reply, message] of transient) {
    test(`lança depois de 3 tentativas: ${name}`, async (t) => {
      const fetchMock = mockFetch(t, reply);

      await assert.rejects(settleWithFakeClock(t, readDocument(PDF_URL)), message);
      assert.equal(fetchMock.mock.callCount(), 3);
    });
  }

  const networkFailure = (code: string) => () => {
    throw new TypeError('fetch failed', { cause: Object.assign(new Error(`getaddrinfo ${code}`), { code }) });
  };

  test('fica indisponível, depois de 3 tentativas, quando o host do PDF não existe mais', async (t) => {
    const fetchMock = mockFetch(t, networkFailure('ENOTFOUND'));

    const reading = await settleWithFakeClock(t, readDocument(PDF_URL));

    assert.equal(reading.status, 'indisponivel');
    assert.match(reading.status === 'indisponivel' ? reading.reason : '', /DNS/);
    assert.equal(fetchMock.mock.callCount(), 3);
  });

  test('continua lançando quando a falha de DNS é temporária', async (t) => {
    mockFetch(t, networkFailure('EAI_AGAIN'));

    await assert.rejects(settleWithFakeClock(t, readDocument(PDF_URL)), /fetch failed/);
  });
});
