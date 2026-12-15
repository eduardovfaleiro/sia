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

  describe('converte o conteúdo em Markdown para a IA', () => {
    const contentText = (rendered: string) => toCleanOportunidade(makeWordPressPost({ content: { rendered } })).contentText;

    test('mantém o endereço dos links', () => {
      const html = '<p>Inscrições pelo <a href="https://bolonha.it/form" target="_blank" rel="noopener">formulário oficial</a>.</p>';
      assert.equal(contentText(html), 'Inscrições pelo [formulário oficial](https://bolonha.it/form).');
    });

    test('mantém listas e títulos', () => {
      const html = '<h3>Requisitos</h3><ul><li>Estar matriculado na UFSC;</li><li>Inglês B2.</li></ul>';
      assert.equal(contentText(html), '### Requisitos\n\n-   Estar matriculado na UFSC;\n-   Inglês B2.');
    });

    test('descarta a formatação do WordPress e decodifica as entidades', () => {
      const html = '<p><span style="font-weight: 400;">Bolsas&nbsp;para a gradua&ccedil;&atilde;o&#8230;</span></p>';
      assert.equal(contentText(html), 'Bolsas para a graduação…');
    });

    test('conteúdo vazio vira texto vazio', () => {
      assert.equal(contentText(''), '');
    });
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
