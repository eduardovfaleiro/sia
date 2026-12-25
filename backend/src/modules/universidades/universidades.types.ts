export const CONTINENTS = [
  'africa',
  'america-central',
  'america-do-norte',
  'america-do-sul',
  'asia',
  'europa',
  'oceania',
] as const;

export type Continent = (typeof CONTINENTS)[number];

export type Convenio = {
  institution: string;
  country: string;
  continent: Continent;
  area: string | null;
  website: string | null;
  startsAt: string | null;
  endsAt: string | null;
  notes: string | null;
  acceptsExchange: boolean;
  location: string | null;
};
