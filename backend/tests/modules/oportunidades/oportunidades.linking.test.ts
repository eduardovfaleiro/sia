import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { linkPublications, type LinkablePublication } from '../../../src/modules/oportunidades/oportunidades.linking.ts';

function publication(id: number, publishedAt: string, title: string, fields: Partial<LinkablePublication> = {}): LinkablePublication {
  return {
    id,
    source: 'sinter',
    title,
    link: `https://sinter.ufsc.br/2026/post-${id}/?lang=pt`,
    publishedAt: `${publishedAt}T12:00:00Z`,
    publicationKind: 'abertura',
    program: null,
    deadline: null,
    documentUrls: [],
    linkedUrls: [],
    ...fields,
  };
}

const retification: Partial<LinkablePublication> = { publicationKind: 'retificacao' };

function mains(...publications: LinkablePublication[]): Record<number, number | null> {
  return Object.fromEntries(linkPublications(publications));
}

describe('linkPublications', () => {
  test('resultado, notícia e publicação sem tipo não se ligam', () => {
    const title = 'Chamada 1/2025/SINTER-ICHIN – 2025 Shanghai Summer School';

    assert.deepEqual(
      mains(
        publication(1, '2025-04-14', title),
        publication(2, '2025-05-12', title, { publicationKind: 'resultado' }),
        publication(3, '2025-05-13', title, { publicationKind: 'noticia' }),
        publication(4, '2025-05-14', title, { publicationKind: null }),
      ),
      { 1: null, 2: null, 3: null, 4: null },
    );
  });

  test('retificação acha a abertura pelo link no texto, apesar de http, domínio antigo, barra e idioma', () => {
    assert.deepEqual(
      mains(
        publication(1, '2025-04-02', 'Oportunidade de Bolsa para alunos de graduação na Pädagogische Hochschule Weingarten (Alemanha)', {
          link: 'https://sinter.ufsc.br/2025/04/02/bolsa-phw/?lang=pt',
        }),
        publication(2, '2025-04-11', 'Retificação Edital 4/SINTER/2025 – PHW (Alemanha)', {
          ...retification,
          linkedUrls: ['http://sinter.paginas.ufsc.br/2025/04/02/bolsa-phw'],
        }),
      ),
      { 1: null, 2: 1 },
    );
  });

  test('retificação acha a abertura pela URL do edital', () => {
    const documentUrls = ['https://sinter.ufsc.br/files/2026/edital-phw.pdf'];

    assert.deepEqual(
      mains(
        publication(1, '2026-02-24', 'Oportunidade de Bolsa na Pädagogische Hochschule Weingarten (Alemanha)', { documentUrls }),
        publication(2, '2026-03-02', 'Retificação do cronograma da bolsa em Weingarten', { ...retification, documentUrls }),
      ),
      { 1: null, 2: 1 },
    );
  });

  test('número do edital só vale dentro da mesma série', () => {
    assert.deepEqual(
      mains(
        publication(1, '2025-04-14', 'Chamada 1/2025/SINTER-ICHIN – Seleção para a 2025 Shanghai Summer School (até 28 de abril de 2025)'),
        publication(2, '2025-04-15', 'Chamada nº 1/2025/SINTER/SEAD/PROPG – Participação de professores em curso gratuito'),
        publication(3, '2025-05-03', 'Retificação de cronograma – Chamada 1/2025/SINTER-ICHIN', retification),
        publication(4, '2025-05-04', 'Retificação Edital Conjunto 1/SINTER/PROPG/2025', retification),
      ),
      { 1: null, 2: null, 3: 1, 4: null },
    );
  });

  test('lê o número escrito sem barras', () => {
    assert.deepEqual(
      mains(
        publication(1, '2026-01-27', 'Edital n° 1 SINTER 2026 – Programa UFSC – UHK'),
        publication(2, '2026-03-06', 'Retificação Edital 1/SINTER/2026 – Alteração do Cronograma de Resultados', retification),
      ),
      { 1: null, 2: 1 },
    );
  });

  test('retificação sem edição no título vai para a abertura mais recente do programa', () => {
    const uhk = { program: 'uhk' };

    assert.deepEqual(
      mains(
        publication(1, '2025-07-11', '[Europa] Inscrições abertas para o Programa UFSC – UHK 2026.1 com bolsa de estudo na República Tcheca', uhk),
        publication(2, '2026-01-27', 'Inscrições abertas para o Programa UFSC – UHK 2026.2 com bolsa de estudo na República Tcheca', uhk),
        publication(3, '2026-03-06', 'Retificação Edital n° 1 SINTER 2026 (Programa UHK) – Alteração do Cronograma de Resultados', {
          ...retification,
          ...uhk,
          linkedUrls: ['https://sinter.ufsc.br/files/cronograma.pdf'],
        }),
      ),
      { 1: null, 2: null, 3: 2 },
    );
  });

  test('abertura sem prazo que aponta para a página fixa do programa entra na edição atual dela', () => {
    const elap = { program: 'elap' };
    const linkedUrls = ['https://sinter.ufsc.br/elap/'];

    assert.deepEqual(
      mains(
        publication(1, '2015-03-28', 'ELAP', { ...elap, link: 'https://sinter.ufsc.br/elap/?lang=pt', deadline: '2026-03-01' }),
        publication(2, '2025-02-02', 'Bolsas de estudo no Canadá – ELAP 2025', { ...elap, linkedUrls }),
        publication(3, '2026-01-30', 'Bolsas de estudo no Canadá – ELAP 2026', { ...elap, linkedUrls }),
        publication(4, '2026-01-31', 'Bolsas de estudo no Canadá', { linkedUrls }),
      ),
      { 1: null, 2: null, 3: 1, 4: null },
    );
  });

  test('retificação com edição no título não vai para outra edição', () => {
    const uhk = { program: 'uhk' };

    assert.deepEqual(
      mains(
        publication(1, '2026-01-27', 'Inscrições abertas para o Programa UFSC – UHK 2026.2', uhk),
        publication(2, '2026-02-01', 'Retificação – Programa UFSC – UHK 2027.1', { ...retification, ...uhk }),
      ),
      { 1: null, 2: null },
    );
  });

  test('retificação acha a abertura pelo título sem os prefixos e sem o prazo', () => {
    assert.deepEqual(
      mains(
        publication(1, '2026-03-20', 'Chamada de voluntários na Faubai 2026 Conference &#8211; Inscrições até 27/3/2026'),
        publication(2, '2026-04-06', '[Prorrogação] Chamada de voluntários na FAUBAI 2026 Conference – Inscrições prorrogadas até 7/4/2026', retification),
        publication(3, '2026-04-20', 'Participe da International Summer School “Ports of the Future” na França (inscrições até 30 de abril)'),
        publication(4, '2026-05-04', '[Prorrogação] Participe da International Summer School “Ports of the Future” na França (inscrições até 6 de maio)', retification),
      ),
      { 1: null, 2: 1, 3: null, 4: 3 },
    );
  });

  test('não liga a abertura posterior nem a publicada mais de 240 dias antes', () => {
    const title = 'Programa Escala Docente AUGM';

    assert.deepEqual(
      mains(
        publication(1, '2025-01-01', title),
        publication(2, '2025-09-10', `Retificação – ${title}`, retification),
        publication(3, '2026-09-10', `Retificação – ${title} 2028`, retification),
        publication(4, '2026-10-01', `${title} 2028`),
      ),
      { 1: null, 2: null, 3: null, 4: null },
    );
  });

  test('lê o número do edital no nome do PDF da abertura, mesmo depois de 240 dias', () => {
    assert.deepEqual(
      mains(
        publication(1, '2025-02-03', 'Inscrições para Intercâmbio de Estudantes de Graduação da UFSC por Acordo Bilateral', {
          program: 'outgoing',
          documentUrls: ['http://sinter.paginas.ufsc.br/files/2025/01/Edital_1_2025_SINTER_-_Outgoing_GCDC_FL_28229-1.pdf'],
        }),
        publication(2, '2025-10-13', '[Programa Outgoing] Alteração do prazo para as inscrições no sistema – Edital 1/SINTER/2025', {
          ...retification,
          program: 'outgoing',
        }),
        publication(3, '2026-10-02', 'Inscrições Abertas – Programa Escala Posgrado AUGM 2027', {
          documentUrls: ['http://sinter.paginas.ufsc.br/files/2026/10/Edital_1_SINTER_PROPG_2026_-_Escala_Posgrado_2026_.pdf'],
        }),
        publication(4, '2026-11-04', 'Retificação Edital Conjunto 1/SINTER/PROPG/2026 – Programa Escala Posgrado AUGM 2027', retification),
      ),
      { 1: null, 2: 1, 3: null, 4: 3 },
    );
  });

  test('número no nome do PDF não vence o número do título nem junta programas diferentes', () => {
    const documentUrls = ['https://sinter.ufsc.br/files/2025/01/Edital_1_2025_SINTER_-_Outgoing.pdf'];

    assert.deepEqual(
      mains(
        publication(1, '2025-02-03', 'Chamada 4/2025/SINTER – Bolsa em Weingarten', { documentUrls }),
        publication(2, '2025-02-04', 'Bolsa em Offenburg', { program: 'offenburg', documentUrls }),
        publication(3, '2025-03-01', 'Alteração do prazo – Edital 1/SINTER/2025', { ...retification, program: 'outgoing' }),
      ),
      { 1: null, 2: null, 3: null },
    );
  });

  test('retificações sem abertura se juntam na mais antiga', () => {
    assert.deepEqual(
      mains(
        publication(1, '2026-07-16', 'Retificação Edital Conjunto nº 1/2026/SINTER/PROPG/PROEX – Jornadas AUGM', retification),
        publication(2, '2026-07-20', 'Retificação 2 Edital Conjunto nº 1/2026/SINTER/PROPG/PROEX – Jornadas AUGM', retification),
      ),
      { 1: null, 2: 1 },
    );
  });

  test('retificação que serve a duas aberturas não se liga', () => {
    assert.deepEqual(
      mains(
        publication(1, '2025-10-09', 'Bolsa na Ravensburg-Weingarten University', { program: 'rwu' }),
        publication(2, '2025-10-10', 'Bolsa na Offenburg University', { program: 'offenburg' }),
        publication(3, '2025-10-20', 'Retificação das bolsas para a Alemanha', {
          ...retification,
          linkedUrls: ['https://sinter.ufsc.br/2026/post-1/', 'https://sinter.ufsc.br/2026/post-2/'],
        }),
      ),
      { 1: null, 2: null, 3: null },
    );
  });

  test('junta a mesma abertura publicada nos dois sites', () => {
    const title = 'Congresso em Bruxelas abre chamada de trabalhos';

    assert.deepEqual(
      mains(publication(2, '2026-12-18', title, { source: 'oportunidades' }), publication(1, '2026-12-17', title)),
      { 1: null, 2: 1 },
    );
  });

  test('título igual com mais de 60 dias não se junta', () => {
    const title = 'Inscrições abertas para Curso de Língua Chinesa – Nível 1';

    assert.deepEqual(mains(publication(1, '2025-06-11', title), publication(2, '2025-09-11', title)), { 1: null, 2: null });
  });

  test('prazo diferente no título mantém as aberturas separadas', () => {
    const title = '[Espanhol] Comunidade universitária da UFSC pode solicitar benefícios oferecidos pelo Instituto Cervantes até';

    assert.deepEqual(
      mains(publication(1, '2025-08-14', `${title} 31 de agosto`), publication(2, '2025-09-02', `${title} 30 de setembro`)),
      { 1: null, 2: null },
    );
  });

  test('junta aberturas do mesmo programa com o mesmo prazo', () => {
    const fields = { program: 'elap', deadline: '2026-03-01' };

    assert.deepEqual(
      mains(
        publication(1, '2026-01-30', 'Inscrições abertas para bolsas de estudo no Canadá – ELAP 2026', fields),
        publication(2, '2026-02-20', 'Lembrete: bolsas no Canadá', fields),
      ),
      { 1: null, 2: 1 },
    );
  });

  test('edições diferentes nunca se juntam, mesmo com edital e prazo iguais', () => {
    const fields = { program: 'uhk', deadline: '2026-09-01', documentUrls: ['https://sinter.ufsc.br/files/uhk.pdf'] };

    assert.deepEqual(
      mains(
        publication(1, '2026-07-01', 'Programa UFSC – UHK 2026.2', fields),
        publication(2, '2026-07-02', 'Programa UFSC – UHK 2027.1', fields),
      ),
      { 1: null, 2: null },
    );
  });

  test('edital geral compartilhado não junta programas diferentes', () => {
    const fields = { deadline: '2025-10-23', documentUrls: ['https://sinter.ufsc.br/files/edital-outgoing.pdf'] };

    assert.deepEqual(
      mains(
        publication(1, '2025-09-29', 'Bolsa na RWU', { ...fields, program: 'rwu' }),
        publication(2, '2025-10-10', 'Bolsa em Offenburg', { ...fields, program: 'offenburg' }),
        publication(3, '2025-10-11', 'Programa Outgoing', { ...fields, program: 'outgoing' }),
        publication(4, '2025-10-12', 'Intercâmbio por acordo bilateral', fields),
      ),
      { 1: null, 2: null, 3: null, 4: null },
    );
  });

  test('mesmo link de edital junta aberturas só com outro indício', () => {
    const documentUrls = ['https://sinter.ufsc.br/files/global-edu.pdf'];
    const deadline = '2027-02-12';

    assert.deepEqual(
      mains(
        publication(1, '2026-12-17', 'UFSC abre editais pelo Programa CAPES GLOBAL.EDU', { documentUrls, deadline }),
        publication(2, '2026-12-17', 'Editais Capes Global.Edu: inscrições até dia 12 de fevereiro', { documentUrls, deadline }),
        publication(3, '2025-10-01', 'Programa Escala Docente AUGM 2027', { documentUrls: ['https://augm.org/regulamento.pdf'] }),
        publication(4, '2025-10-02', 'Programa Escala Posgrado AUGM 2027', { documentUrls: ['https://augm.org/regulamento.pdf'] }),
      ),
      { 1: null, 2: 1, 3: null, 4: null },
    );
  });

  test('não forma cadeia e não depende da ordem de entrada', () => {
    const title = 'Summer School na Université de Caen Normandie';
    const publications = [
      publication(1, '2026-03-01', title),
      publication(2, '2026-04-01', title),
      publication(3, '2026-05-15', title),
      publication(4, '2026-05-20', `Retificação – ${title}`, retification),
    ];
    const expected = { 1: null, 2: 1, 3: 1, 4: 1 };

    assert.deepEqual(mains(...publications), expected);
    assert.deepEqual(mains(...publications.toReversed()), expected);
  });
});
