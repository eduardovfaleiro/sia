import { boolean, char, date, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { CONTINENTS } from './universidades.types.ts';

export const continentName = pgEnum('continente', CONTINENTS);

export const universidadesConvenios = pgTable('universidades_convenios', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  institution: text('instituicao').notNull(),
  country: char('pais', { length: 2 }).notNull(),
  continent: continentName('continente').notNull(),
  area: text('area'),
  website: text('site'),
  startsAt: date('inicio', { mode: 'string' }),
  endsAt: date('termino', { mode: 'string' }),
  notes: text('observacoes'),
  acceptsExchange: boolean('aceita_intercambio').notNull(),
  location: text('localizacao'),
  updatedAt: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
});
