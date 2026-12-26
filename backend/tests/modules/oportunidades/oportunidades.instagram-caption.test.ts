import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import {
  buildCaption,
  writeOpening,
  type PostableOportunidade,
} from '../../../src/modules/oportunidades/oportunidades.instagram-caption.ts';
import type { AiClient } from '../../../src/shared/ai-client.ts';

const bolsa: PostableOportunidade = {
  id: 1,
  title: 'Bolsa Mérito 2027',
  kind: 'intercambio',
  summary: 'Bolsa de R$ 1.400 por mês, por até 6 meses.',
  deadline: '2027-01-08',
  countries: ['CL'],
  scholarship: 'sim',
  benefits: ['R$ 1.400 por mês'],
  eligibility: 'Estudantes de graduação da UFSC.',
};

function clientWith(...answers: (string | Error)[]) {
  let calls = 0;
  const client: AiClient = {
    async complete() {
      const answer = answers[calls++];
      if (answer === undefined) throw new Error('pedido inesperado');
      if (answer instanceof Error) throw answer;
      return { text: answer, usage: { inputTokens: 1, outputTokens: 1, cachedInputTokens: 0 } };
    },
  };
  return { client, calls: () => calls };
}

const silence = (t: TestContext) => t.mock.method(console, 'warn', () => {});

describe('buildCaption', () => {
  test('o prazo e quem pode vêm da ficha, não da IA', () => {
    const caption = buildCaption(bolsa, 'Abriu bolsa no Chile.');
    assert.ok(caption.startsWith('Abriu bolsa no Chile.\n'));
    assert.match(caption, /Quem pode: Estudantes de graduação da UFSC\./);
    assert.match(caption, /Prazo: 8 de janeiro de 2027\./);
    assert.match(caption, /sem vínculo oficial com a UFSC/);
    assert.match(caption, /#UFSC.*#Bolsa/);
    assert.match(caption, /Instagram oficial da SINTER: @sinterufsc\n/);
    assert.match(caption, /Site oficial das oportunidades: oportunidadesinternacionais\.ufsc\.br\n/);
  });

  test('a categoria Auxílios tem a própria hashtag', () => {
    assert.match(buildCaption({ ...bolsa, kind: 'auxilios' }, 'Texto.'), /#UFSC #Auxílio /);
  });

  test('sem prazo, diz que ele não foi informado', () => {
    assert.match(buildCaption({ ...bolsa, deadline: null }, 'Texto.'), /Prazo: não informado/);
  });

  test('cabe no limite do Instagram mesmo com textos enormes', () => {
    const caption = buildCaption({ ...bolsa, eligibility: 'Estudantes. '.repeat(500) }, 'Texto.');
    assert.ok(caption.length <= 2200);
    assert.match(caption, /Prazo: 8 de janeiro/);
  });
});

describe('writeOpening', () => {
  test('usa o texto da IA quando ele só tem números da ficha', async () => {
    const { client } = clientWith('Abriu bolsa de R$ 1.400 por mês, por até 6 meses.');
    assert.equal(await writeOpening(client, bolsa), 'Abriu bolsa de R$ 1.400 por mês, por até 6 meses.');
  });

  for (const [reason, invalid] of [
    ['número que não está na ficha', 'Abriu bolsa de R$ 2.000 por mês.'],
    ['emoji', 'Abriu bolsa no Chile 🎉'],
    ['link', 'Veja em https://exemplo.com'],
    ['hashtag', 'Abriu bolsa #UFSC'],
    ['texto longo demais', 'Bolsa. '.repeat(200)],
  ] as const) {
    test(`recusa ${reason} e pede de novo`, async (t) => {
      silence(t);
      const { client, calls } = clientWith(invalid, 'Abriu bolsa no Chile.');
      assert.equal(await writeOpening(client, bolsa), 'Abriu bolsa no Chile.');
      assert.equal(calls(), 2);
    });
  }

  test('se a IA falha ou insiste no erro, usa o resumo da ficha', async (t) => {
    silence(t);
    assert.equal(await writeOpening(clientWith('Bolsa 🎉', 'Bolsa 🎉').client, bolsa), bolsa.summary);
    assert.equal(await writeOpening(clientWith(new Error('sem crédito')).client, bolsa), bolsa.summary);
  });
});
