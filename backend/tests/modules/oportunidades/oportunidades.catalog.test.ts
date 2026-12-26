import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Pool } from 'pg';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import { enableReadOnlyLogin } from '../../../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import { oportunidadesDocumentLinks, oportunidadesDocuments } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { createCatalog } from '../../../src/modules/oportunidades/oportunidades.catalog.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const readOnlyUrl = process.env.READONLY_DATABASE_URL ?? '';
let pool: Pool;

before(async () => {
  await enableReadOnlyLogin(readOnlyUrl);
  pool = new Pool({ connectionString: readOnlyUrl, max: 2 });
});

after(async () => {
  await pool.end();
});

describe('createCatalog', () => {
  test('lê as views do ouro com o papel só de leitura, com a documentação das colunas', async (t) => {
    await ingestWith(t, {
      pages: [
        [
          makeWordPressPost({ id: 1, date_gmt: '2026-01-10T12:00:00', title: { rendered: 'Bolsa na Itália' } }),
          makeWordPressPost({ id: 2, date_gmt: '2026-03-10T12:00:00', title: { rendered: 'Escola de verão' } }),
        ],
      ],
    });
    await importDetails(
      [{ wpId: 1, countries: ['IT'], deadline: '2999-04-30', scholarship: 'sim', audience: ['graduacao'] }],
      { schemaVersion: 'v1', model: 'claude-haiku-5-5' },
    );
    const first = await idOf(1);
    const second = await idOf(2);
    const [document] = await db
      .insert(oportunidadesDocuments)
      .values({ url: 'https://sinter.ufsc.br/edital.pdf', hash: 'abc', text: 'Texto do edital', status: 'disponivel' })
      .returning({ id: oportunidadesDocuments.id });
    await db
      .insert(oportunidadesDocumentLinks)
      .values({ opportunityId: first, documentId: document!.id, title: 'Edital' });

    const catalog = createCatalog(pool);
    const listed = await catalog.list({}, { undatedSince: null, page: 1, pageSize: 10 });
    const [opportunity] = await catalog.read([first]);

    assert.match(catalog.today(), /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(listed.rows.map(({ id }) => id), [first, second]);
    assert.deepEqual([listed.found, listed.total], [2, 2]);
    assert.equal(listed.rows[0]?.prazo, '2999-04-30');
    assert.equal(opportunity?.prazo, '2999-04-30');
    assert.equal(opportunity?.link, makeWordPressPost().link);
    assert.equal(typeof opportunity?.texto, 'string');
    assert.ok(Array.isArray(opportunity?.fontes));
    assert.deepEqual(await catalog.readDocument(document!.id), {
      documento_id: document!.id,
      oportunidade_id: first,
      titulo: 'Edital',
      url: 'https://sinter.ufsc.br/edital.pdf',
      texto: 'Texto do edital',
    });
    assert.deepEqual(
      (await catalog.documentsOf([first])).map(({ documento_id }) => documento_id),
      [document!.id],
    );
    assert.equal((await catalog.listUniversities({}, { notesUpTo: 10, page: 1, pageSize: 10 })).total, 0);
    assert.ok((await catalog.docs()).columns.some((column) => column.name === 'situacao' && column.description));
  });

  test('o papel só de leitura tem tempo máximo por consulta e não escreve', async () => {
    const { rows } = await pool.query(
      `select current_setting('statement_timeout') as timeout, current_setting('default_transaction_read_only') as read_only`,
    );

    assert.deepEqual(rows, [{ timeout: '5s', read_only: 'on' }]);
  });
});
