import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  oportunidadesDocumentLinks,
  oportunidadesDocuments,
  oportunidadesRaw,
} from '../../../src/modules/oportunidades/oportunidades.schema.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { idOf, ingestWith } from './oportunidades.seed.ts';

useTestDatabase();

const url = 'https://sinter.ufsc.br/edital.pdf';
const violates = (constraint: string) => (error: Error) => String(error.cause).includes(constraint);

describe('tabelas dos documentos', () => {
  test('aceita um documento disponível e um indisponível', async () => {
    await db.insert(oportunidadesDocuments).values([
      { url, status: 'disponivel', text: 'Edital', hash: 'abc' },
      { url: `${url}?2`, status: 'indisponivel', reason: 'HTTP 404' },
    ]);

    assert.equal((await db.select().from(oportunidadesDocuments)).length, 2);
  });

  test('um documento disponível precisa de texto e hash', async () => {
    for (const incomplete of [{ text: 'Edital' }, { hash: 'abc' }]) {
      await assert.rejects(
        db.insert(oportunidadesDocuments).values({ url, status: 'disponivel', ...incomplete }),
        violates('disponivel_com_texto_e_hash'),
      );
    }
  });

  test('o motivo existe só, e sempre, no documento indisponível', async () => {
    await assert.rejects(
      db.insert(oportunidadesDocuments).values({ url, status: 'indisponivel' }),
      violates('motivo_somente_em_indisponivel'),
    );
    await assert.rejects(
      db.insert(oportunidadesDocuments).values({ url, status: 'disponivel', text: 'a', hash: 'b', reason: 'x' }),
      violates('motivo_somente_em_indisponivel'),
    );
  });

  test('o vínculo some junto com a publicação', async (t) => {
    await ingestWith(t, { sinter: { posts: [[makeWordPressPost({ id: 1 })]] } });
    const [document] = await db
      .insert(oportunidadesDocuments)
      .values({ url, status: 'disponivel', text: 'Edital', hash: 'abc' })
      .returning();
    await db
      .insert(oportunidadesDocumentLinks)
      .values({ opportunityId: await idOf(1, 'sinter'), documentId: document!.id, title: 'Edital' });

    await db.delete(oportunidadesRaw);

    assert.deepEqual(await db.select().from(oportunidadesDocumentLinks), []);
  });
});
