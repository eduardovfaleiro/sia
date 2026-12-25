import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { parseFicha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';

const sourceText = [
  'Programa UHK com bolsa na República Tcheca',
  'As **inscrições** vão de 31 de julho a  2 de setembro de 2026, pelo',
  '[Sistema de Inscrições](https://caufsc.sistemas.ufsc.br/;jsessionid=ABC123).',
  'Dúvidas: programas.sinter@contato.ufsc.br',
].join('\n');

const valid = {
  publicationKind: 'abertura',
  kind: 'intercambio',
  program: 'uhk',
  ufscSelection: true,
  opensAt: '2026-07-31',
  deadline: '2026-09-02',
  deadlineEvidence: 'de 31 de julho a 2 de setembro de 2026',
  countries: ['CZ'],
  scholarship: 'sim',
  audience: ['graduacao'],
  languages: [],
  online: false,
  summary: 'Intercâmbio de um semestre na Universidade Hradec Králové.',
  benefits: ['Bolsa de 50.000 coroas tchecas'],
  eligibility: null,
  eligibleCourses: ['História'],
  steps: ['Inscrever-se no sistema da SINTER'],
  vacancies: null,
  contact: 'programas.sinter@contato.ufsc.br',
  applyUrl: 'https://caufsc.sistemas.ufsc.br/',
};

const notOpportunity = {
  ...valid,
  publicationKind: 'noticia',
  kind: null,
  program: null,
  ufscSelection: false,
  opensAt: null,
  deadline: null,
  deadlineEvidence: null,
  scholarship: 'nao_informado',
  audience: [],
  benefits: [],
  eligibleCourses: [],
  steps: [],
  contact: null,
  applyUrl: null,
};

function parse(changes: Record<string, unknown> = {}, text = sourceText) {
  return parseFicha({ ...valid, ...changes }, text);
}

function withDeadline(deadline: string, evidence: string, text = `Inscreva-se: ${evidence}.`) {
  return parse({ opensAt: null, deadline, deadlineEvidence: evidence, applyUrl: null, contact: null }, text);
}

describe('parseFicha: formato', () => {
  test('aceita uma ficha válida', () => {
    assert.deepEqual(parse(), valid);
  });

  test('ordena países e público', () => {
    const ficha = parse({ countries: ['SK', 'CZ'], audience: ['pos_graduacao', 'graduacao'] });
    assert.deepEqual(ficha.countries, ['CZ', 'SK']);
    assert.deepEqual(ficha.audience, ['graduacao', 'pos_graduacao']);
  });

  test('diz o campo quando o valor está fora da lista', () => {
    assert.throws(() => parse({ publicationKind: 'edital' }), /publicationKind/);
    assert.throws(() => parse({ kind: 'estagio' }), /kind/);
    assert.throws(() => parse({ program: 'erasmus' }), /program/);
    assert.throws(() => parse({ scholarship: 'talvez' }), /scholarship/);
    assert.throws(() => parse({ countries: ['Itália'] }), /countries/);
  });

  test('rejeita campo ausente e campo desconhecido', () => {
    const { vacancies: _, ...incomplete } = valid;
    assert.throws(() => parseFicha(incomplete, sourceText), /vacancies/);
    assert.throws(() => parse({ prazo: '2026-09-02' }), /prazo/);
    assert.throws(() => parseFicha(null, sourceText), /Ficha inválida/);
  });

  test('rejeita itens repetidos nas listas', () => {
    assert.throws(() => parse({ countries: ['CZ', 'CZ'] }), /countries.*repetid/);
  });

  test('rejeita vagas que não são um inteiro positivo', () => {
    for (const vacancies of [0, -1, 1.5, '5']) assert.throws(() => parse({ vacancies }), /vacancies/);
    assert.equal(parse({ vacancies: 11 }).vacancies, 11);
  });
});

describe('parseFicha: datas', () => {
  test('rejeita data que não existe no calendário', () => {
    assert.throws(() => parse({ deadline: '2026-09-31' }), /deadline/);
    assert.throws(() => parse({ opensAt: '31/07/2026' }), /opensAt/);
  });

  test('rejeita abertura posterior ao prazo', () => {
    assert.throws(() => parse({ opensAt: '2026-09-03' }), /opensAt/);
  });

  test('exige o trecho que comprova o prazo, e só quando há prazo', () => {
    assert.throws(() => parse({ deadlineEvidence: null }), /deadlineEvidence/);
    assert.throws(() => parse({ deadline: null }), /deadlineEvidence/);
    assert.equal(parse({ deadline: null, deadlineEvidence: null }).deadline, null);
  });

  test('rejeita trecho que não está no texto', () => {
    assert.throws(() => parse({ deadlineEvidence: 'até o dia 2 de setembro' }), /deadlineEvidence.*não está no texto/);
  });

  test('encontra o trecho ignorando espaços, caixa e marcação Markdown', () => {
    const ficha = withDeadline('2026-03-27', 'INSCRIÇÕES: até 27/03/2026', '- **Inscrições:**  até\n_27/03/2026_');
    assert.equal(ficha.deadline, '2026-03-27');
  });

  test('não aceita trecho que corta um número no meio', () => {
    assert.throws(() => withDeadline('2026-05-05', '5 de maio', 'Até 15 de maio.'), /não está no texto/);
  });

  test('aceita as formas usuais de escrever o dia', () => {
    const cases: [string, string][] = [
      ['2026-05-15', 'De 12/5 a 15/5/2026'],
      ['2026-04-30', 'até 30 abril de 2026'],
      ['2026-06-01', 'até dia 1º de junho'],
      ['2026-03-27', 'de 16 a 27 de março de 2026'],
      ['2026-02-18', '18 e 25 de fevereiro'],
      ['2026-09-30', 'until September 30th, 2026'],
      ['2026-04-17', 'hasta el 17 de abril'],
      ['2026-10-02', '2026-10-02'],
    ];
    for (const [deadline, evidence] of cases) assert.equal(withDeadline(deadline, evidence).deadline, deadline, evidence);
  });

  test('rejeita trecho que comprova outro dia, outro mês ou outro ano', () => {
    assert.throws(() => withDeadline('2026-05-16', 'até 15 de maio'), /deadlineEvidence/);
    assert.throws(() => withDeadline('2026-06-15', 'até 15 de maio'), /deadlineEvidence/);
    assert.throws(() => withDeadline('2025-05-15', 'até 15 de maio de 2026'), /deadlineEvidence/);
    assert.throws(() => withDeadline('2025-05-15', 'até 15/05/2026'), /deadlineEvidence/);
    assert.throws(() => withDeadline('2026-05-31', 'até o final de maio'), /deadlineEvidence/);
  });
});

describe('parseFicha: endereço e contato', () => {
  test('aceita endereço que está no texto, com ou sem o id de sessão', () => {
    const full = 'https://caufsc.sistemas.ufsc.br/;jsessionid=ABC123';
    assert.equal(parse({ applyUrl: full }).applyUrl, full);
    assert.equal(parse().applyUrl, 'https://caufsc.sistemas.ufsc.br/');
  });

  test('rejeita endereço que não está no texto, mesmo sendo pedaço de um', () => {
    assert.throws(() => parse({ applyUrl: 'https://exemplo.org/inscricao' }), /applyUrl/);
    assert.throws(() => parse({ applyUrl: 'https://caufsc.sistemas' }), /applyUrl/);
  });

  test('rejeita endereço que não é http(s)', () => {
    assert.throws(() => parse({ applyUrl: 'mailto:programas.sinter@contato.ufsc.br' }), /applyUrl/);
  });

  test('rejeita contato que não é e-mail ou não está no texto', () => {
    assert.throws(() => parse({ contact: 'SINTER' }), /contact/);
    assert.throws(() => parse({ contact: 'outro@contato.ufsc.br' }), /contact/);
  });
});

describe('parseFicha: coerência', () => {
  test('abertura e retificação precisam do tipo', () => {
    assert.throws(() => parse({ kind: null }), /kind/);
    assert.throws(() => parse({ publicationKind: 'retificacao', kind: null }), /kind/);
  });

  test('aceita notícia e resultado sem dados de inscrição', () => {
    assert.equal(parseFicha(notOpportunity, sourceText).kind, null);
    assert.equal(parseFicha({ ...notOpportunity, publicationKind: 'resultado', program: 'uhk' }, sourceText).program, 'uhk');
  });

  test('notícia e resultado não têm dados de oportunidade', () => {
    const forbidden = {
      kind: 'intercambio',
      deadline: '2026-09-02',
      opensAt: '2026-07-31',
      applyUrl: 'https://caufsc.sistemas.ufsc.br/',
      scholarship: 'sim',
      audience: ['graduacao'],
      benefits: ['Bolsa'],
      steps: ['Inscrever-se'],
      vacancies: 3,
    };
    for (const [field, value] of Object.entries(forbidden)) {
      const ficha = { ...notOpportunity, [field]: value, deadlineEvidence: field === 'deadline' ? valid.deadlineEvidence : null };
      assert.throws(() => parseFicha(ficha, sourceText), new RegExp(field), field);
    }
  });

  test('idiomas só valem para cursos e descontos', () => {
    assert.throws(() => parse({ languages: ['ingles'] }), /languages/);
    assert.deepEqual(parse({ kind: 'cursos_descontos', languages: ['ingles'] }).languages, ['ingles']);
  });
});

describe('gabarito v2', () => {
  const gabarito = JSON.parse(
    readFileSync(new URL('../../../evals/oportunidades/gabarito-v2.json', import.meta.url), 'utf8'),
  ) as { wpId: number; sourceText: string; expected: unknown }[];

  test('toda ficha esperada passa na validação contra o próprio texto', () => {
    assert.equal(gabarito.length, 20);
    for (const item of gabarito) {
      assert.doesNotThrow(() => parseFicha(item.expected, item.sourceText), `post ${item.wpId}`);
    }
  });
});
