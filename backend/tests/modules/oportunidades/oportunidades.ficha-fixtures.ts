import type { Ficha } from '../../../src/modules/oportunidades/oportunidades.ficha.ts';

export function makeFicha(overrides: Partial<Ficha> = {}): Ficha {
  return {
    publicationKind: 'abertura',
    kind: 'intercambio',
    program: null,
    ufscSelection: false,
    opensAt: null,
    deadline: null,
    deadlineEvidence: null,
    countries: [],
    scholarship: 'nao_informado',
    audience: [],
    languages: [],
    online: false,
    summary: 'Resumo',
    benefits: [],
    eligibility: null,
    eligibleCourses: [],
    steps: [],
    vacancies: null,
    contact: null,
    applyUrl: null,
    ...overrides,
  };
}
