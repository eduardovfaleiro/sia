import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import timers from 'node:timers/promises';
import { eq, sql } from 'drizzle-orm';
import { runIngestion } from '../../../src/modules/oportunidades/oportunidades.ingestion.ts';
import { runReprocessing } from '../../../src/modules/oportunidades/oportunidades.reprocessing.ts';
import {
  oportunidades,
  oportunidadesDocumentLinks,
  oportunidadesDocuments,
  oportunidadesIngestions,
  oportunidadesRaw,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost, mockWordPress, pdfReply } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const EDITAL = 'https://sinter.ufsc.br/files/edital.pdf';
const OTHER = 'https://sinter.ufsc.br/files/outro.pdf';

const monthsAgo = (months: number) => {
  const date = new Date();
  date.setUTCMonth(date.getUTCMonth() - months);
  return date.toISOString().slice(0, 19);
};

const link = (url: string, text = 'Edital') => `<a href="${url}">${text}</a>`;

function postWith(html: string, overrides: Parameters<typeof makeWordPressPost>[0] = {}) {
  return makeWordPressPost({ id: 1, date_gmt: monthsAgo(1), content: { rendered: html }, ...overrides });
}

const documents = () => db.select().from(oportunidadesDocuments).orderBy(oportunidadesDocuments.id);
const links = () =>
  db
    .select()
    .from(oportunidadesDocumentLinks)
    .orderBy(oportunidadesDocumentLinks.opportunityId, oportunidadesDocumentLinks.documentId);

const status = (code: number) => () => new Response(null, { status: code });

describe('editais na ingestão', () => {
  test('lê o PDF das publicações das duas origens e liga cada uma ao documento', async (t) => {
    await ingestWith(t, {
      pages: [[postWith(link(EDITAL, 'Edital 1'))]],
      sinter: { posts: [[postWith(link(EDITAL, 'Edital SINTER') + link(OTHER, 'Anexo'))]] },
      documents: { [EDITAL]: pdfReply('Inscricoes abertas'), [OTHER]: pdfReply('Anexo um') },
    });

    const stored = await documents();
    assert.deepEqual(
      stored.map(({ url, status, text }) => ({ url, status, text })),
      [
        { url: EDITAL, status: 'disponivel', text: 'Inscricoes abertas' },
        { url: OTHER, status: 'disponivel', text: 'Anexo um' },
      ],
    );
    assert.deepEqual(await links(), [
      { opportunityId: await idOf(1), documentId: stored[0]!.id, title: 'Edital 1' },
      { opportunityId: await idOf(1, 'sinter'), documentId: stored[0]!.id, title: 'Edital SINTER' },
      { opportunityId: await idOf(1, 'sinter'), documentId: stored[1]!.id, title: 'Anexo' },
    ]);
  });

  test('nunca baixa PDF de publicação de resultado, nem de link que anuncia resultado', async (t) => {
    const fetchMock = mockWordPress(t, {
      pages: [
        [
          postWith(link(EDITAL), { title: { rendered: 'Resultado &#8211; Edital 1' } }),
          postWith(link(OTHER, 'Resultado final'), { id: 2 }),
        ],
      ],
    });

    await runIngestion();

    assert.equal(fetchMock.mock.calls.filter((call) => String(call.arguments[0]).endsWith('.pdf')).length, 0);
    assert.deepEqual(await documents(), []);
    const rows = await db.select().from(oportunidades).orderBy(oportunidades.id);
    assert.deepEqual(rows.map((row) => row.isResult), [true, false]);
  });

  test('não lê mais de 6 documentos ao mesmo tempo', async (t) => {
    const urls = Array.from({ length: 14 }, (_, i) => `https://sinter.ufsc.br/files/${i}.pdf`);
    let running = 0;
    let peak = 0;
    const slow = async () => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setImmediate(resolve));
      running -= 1;
      return pdfReply('texto')();
    };
    await ingestWith(t, {
      pages: [[postWith(urls.map((url) => link(url)).join(''))]],
      documents: Object.fromEntries(urls.map((url) => [url, slow as unknown as () => Response])),
    });

    assert.equal(peak, 6);
    assert.equal((await documents()).length, 14);
  });

  test('relê o documento de publicação recente, e atualizado_em só muda quando o conteúdo muda', async (t) => {
    const pages = [[postWith(link(EDITAL))]];
    await ingestWith(t, { pages, documents: { [EDITAL]: pdfReply('versao um') } });
    const [first] = await documents();

    await ingestWith(t, { pages, documents: { [EDITAL]: pdfReply('versao um') } });
    const [same] = await documents();
    await ingestWith(t, { pages, documents: { [EDITAL]: pdfReply('versao dois') } });
    const [changed] = await documents();

    assert.deepEqual(same!.updatedAt, first!.updatedAt);
    assert.ok(same!.checkedAt > first!.checkedAt);
    assert.equal(changed!.text, 'versao dois');
    assert.ok(changed!.updatedAt > same!.updatedAt);
  });

  test('não relê o documento guardado de publicação com mais de 6 meses, mas relê o indisponível', async (t) => {
    const old = { date_gmt: monthsAgo(8) };
    const pages = [[postWith(link(EDITAL) + link(OTHER), old)]];
    await ingestWith(t, { pages, documents: { [EDITAL]: pdfReply('original'), [OTHER]: status(404) } });

    await ingestWith(t, { pages, documents: { [EDITAL]: pdfReply('trocado'), [OTHER]: pdfReply('voltou') } });

    assert.deepEqual(
      (await documents()).map(({ status, text, reason }) => ({ status, text, reason })),
      [
        { status: 'disponivel', text: 'original', reason: null },
        { status: 'disponivel', text: 'voltou', reason: null },
      ],
    );
  });

  test('um documento que hoje dá 404 mantém o texto guardado e o vínculo', async (t) => {
    const pages = [[postWith(link(EDITAL))]];
    await ingestWith(t, { pages, documents: { [EDITAL]: pdfReply('texto bom') } });
    const [before] = await documents();

    await ingestWith(t, { pages, documents: { [EDITAL]: status(404) } });

    const [after] = await documents();
    assert.deepEqual({ ...after, checkedAt: null }, { ...before, checkedAt: null });
    assert.ok(after!.checkedAt > before!.checkedAt);
    assert.equal((await links()).length, 1);
  });

  test('uma falha permanente vira indisponível com o motivo', async (t) => {
    await ingestWith(t, { pages: [[postWith(link(EDITAL))]], documents: { [EDITAL]: status(404) } });

    const [document] = await documents();
    assert.equal(document?.status, 'indisponivel');
    assert.match(document?.reason ?? '', /404/);
    assert.equal(document?.text, null);
  });

  test('remove o vínculo que sumiu do post', async (t) => {
    const documentsOnline = { [EDITAL]: pdfReply('a'), [OTHER]: pdfReply('b') };
    await ingestWith(t, { pages: [[postWith(link(EDITAL) + link(OTHER))]], documents: documentsOnline });

    await ingestWith(t, { pages: [[postWith(link(OTHER, 'Anexo novo'))]], documents: documentsOnline });

    assert.deepEqual((await links()).map((row) => row.title), ['Anexo novo']);
  });

  test('uma falha passageira na leitura aborta tudo e nada é gravado', async (t) => {
    t.mock.method(timers, 'setTimeout', async () => {});
    t.mock.method(console, 'warn', () => {});
    mockWordPress(t, { pages: [[postWith(link(EDITAL))]], documents: { [EDITAL]: status(503) } });

    await assert.rejects(runIngestion(), /HTTP 503/);

    assert.deepEqual(await db.select().from(oportunidadesRaw), []);
    assert.deepEqual(await documents(), []);
    const [ingestion] = await db.select().from(oportunidadesIngestions);
    assert.equal(ingestion?.status, 'falha');
  });
});

describe('eh_resultado', () => {
  const result = postWith('<p>a</p>', { title: { rendered: 'Homologação das inscrições' } });

  test('a ingestão corrige a marca de um post que não mudou', async (t) => {
    await ingestWith(t, { pages: [[result]] });
    await db.update(oportunidades).set({ isResult: false });

    await ingestWith(t, { pages: [[result]] });

    const [row] = await db.select().from(oportunidades);
    assert.equal(row?.isResult, true);
  });

  test('o reprocessamento preenche a marca', async (t) => {
    await ingestWith(t, { pages: [[result]] });
    await db.update(oportunidades).set({ isResult: false }).where(eq(oportunidades.id, await idOf(1)));

    const summary = await runReprocessing();

    assert.equal(summary.changed, 1);
    const [row] = await db.select({ isResult: oportunidades.isResult }).from(oportunidades).where(sql`true`);
    assert.equal(row?.isResult, true);
  });
});
