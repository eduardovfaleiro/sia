import type { WordPressPost } from '../../../src/modules/oportunidades/oportunidades.source.ts';

/**
 * Dados de teste. `makeWordPressPost` cria um post no formato da API do WordPress com valores
 * realistas; cada teste sobrescreve só o que importa para ele.
 */
export function makeWordPressPost(overrides: Partial<WordPressPost> = {}): WordPressPost {
  return {
    id: 7853,
    date_gmt: '2026-11-23T14:27:11',
    modified_gmt: '2026-11-23T14:27:19',
    link: 'https://oportunidadesinternacionais.ufsc.br/2026/11/23/alemanha-international-student-week/',
    title: { rendered: '[Alemanha] International Student Week in Ilmenau 2027' },
    content: { rendered: '<p>A TU Ilmenau abre inscrições até 1º de dezembro.</p>' },
    ...overrides,
  };
}
