import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { Pool } from 'pg';
import { importDetails } from '../../../src/modules/oportunidades/oportunidades.details-import.ts';
import { enableReadOnlyLogin } from '../../../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import { oportunidadesDocumentLinks, oportunidadesDocuments } from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { loadSnapshot } from '../../../src/modules/oportunidades/oportunidades.snapshot.ts';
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

describe('loadSnapshot', () => {
  test('copia as três views, com a documentação e a data de hoje em Brasília', async (t) => {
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

    const snapshot = await loadSnapshot(pool);

    assert.match(snapshot.today, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual([...snapshot.opportunities.keys()], [second, first]);
    const opportunity = snapshot.opportunities.get(first);
    assert.equal(opportunity?.prazo, '2999-04-30');
    assert.equal(opportunity?.link, makeWordPressPost().link);
    assert.equal(typeof opportunity?.texto, 'string');
    assert.ok(Array.isArray(opportunity?.fontes));
    assert.deepEqual(snapshot.documents, [
      {
        documento_id: document!.id,
        oportunidade_id: first,
        titulo: 'Edital',
        url: 'https://sinter.ufsc.br/edital.pdf',
        texto: 'Texto do edital',
      },
    ]);
    assert.ok(Array.isArray(snapshot.universities));
    assert.ok(snapshot.columns.some((column) => column.name === 'situacao' && column.description));
  });
});
