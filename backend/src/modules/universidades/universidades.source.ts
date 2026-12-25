import { fetchExternal } from '../../shared/external-http.ts';
import type { Continent } from './universidades.types.ts';

const BASE_URL = 'https://sinter.ufsc.br/instituicoes-conveniadas';
const CONTINENTS: Continent[] = [
  'africa',
  'america-central',
  'america-do-norte',
  'america-do-sul',
  'asia',
  'europa',
  'oceania',
];

export type ConveniosPage = { continent: Continent; html: string };

export function fetchConveniosPages(): Promise<ConveniosPage[]> {
  return Promise.all(CONTINENTS.map(fetchConveniosPage));
}

async function fetchConveniosPage(continent: Continent): Promise<ConveniosPage> {
  const html = await fetchExternal(`${BASE_URL}/${continent}/?lang=pt`, { read: (response) => response.text() });
  return { continent, html };
}
