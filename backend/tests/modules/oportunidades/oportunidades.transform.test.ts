import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { makeWordPressPost } from './oportunidades.fixtures.ts';
import { toCleanOportunidade } from '../../../src/modules/oportunidades/oportunidades.transform.ts';

describe('toCleanOportunidade', () => {
  test('mantém id, link e conteúdo como vieram', () => {
    const post = makeWordPressPost({ id: 42, content: { rendered: '<p>Olá &amp; até logo</p>' } });

    const oportunidade = toCleanOportunidade(post);

    assert.equal(oportunidade.id, 42);
    assert.equal(oportunidade.link, post.link);
    assert.equal(oportunidade.contentHtml, '<p>Olá &amp; até logo</p>');
  });

  test('interpreta as datas do WordPress como UTC', () => {
    const post = makeWordPressPost({ date_gmt: '2026-11-23T14:27:11', modified_gmt: '2026-11-24T08:00:00' });

    const oportunidade = toCleanOportunidade(post);

    assert.equal(oportunidade.publishedAt.toISOString(), '2026-11-23T14:27:11.000Z');
    assert.equal(oportunidade.modifiedAt.toISOString(), '2026-11-24T08:00:00.000Z');
  });

  test('rejeita uma data que não dá para interpretar', () => {
    const post = makeWordPressPost({ modified_gmt: 'data-invalida' });

    assert.throws(() => toCleanOportunidade(post), /Data inválida: "data-invalida"/);
  });

  describe('decodifica entidades HTML do título', () => {
    const cases: [description: string, rendered: string, expected: string][] = [
      ['numéricas decimais', '[Espanha &#8211; Online] Edital', '[Espanha – Online] Edital'],
      ['numéricas hexadecimais', 'Aspas &#x201C;curvas&#x201D;', 'Aspas “curvas”'],
      ['nomeadas', 'Pesquisa &amp; Extensão &quot;2027&quot;', 'Pesquisa & Extensão "2027"'],
      ['nomeadas em maiúsculas', 'A &AMP; B', 'A & B'],
      ['desconhecidas ficam como estão', 'Preço &euro; 50', 'Preço &euro; 50'],
      ['título sem entidades', 'Bolsa na Alemanha', 'Bolsa na Alemanha'],
    ];

    for (const [description, rendered, expected] of cases) {
      test(description, () => {
        const post = makeWordPressPost({ title: { rendered } });
        assert.equal(toCleanOportunidade(post).title, expected);
      });
    }
  });
});
