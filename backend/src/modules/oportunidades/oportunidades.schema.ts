import { sql } from 'drizzle-orm';
import { boolean, check, integer, jsonb, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const ingestionStatus = pgEnum('status_ingestao', ['em_andamento', 'sucesso', 'falha']);

export const oportunidadesIngestions = pgTable(
  'oportunidades_ingestoes',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    startedAt: timestamptz('iniciada_em').notNull().defaultNow(),
    finishedAt: timestamptz('finalizada_em'),
    status: ingestionStatus('status').notNull().default('em_andamento'),
    received: integer('recebidas').notNull().default(0),
    inserted: integer('novas').notNull().default(0),
    updated: integer('atualizadas').notNull().default(0),
    unchanged: integer('inalteradas').notNull().default(0),
    removed: integer('removidas').notNull().default(0),
    complete: boolean('coleta_completa'),
    error: text('erro'),
  },
  (t) => [
    check('finalizada_em_conforme_status', sql`(${t.status} = 'em_andamento') = (${t.finishedAt} is null)`),
    check('finalizada_apos_inicio', sql`${t.finishedAt} >= ${t.startedAt}`),
    check('erro_somente_em_falha', sql`(${t.status} = 'falha') = (${t.error} is not null)`),
  ],
);

export const oportunidadesReprocessings = pgTable(
  'oportunidades_reprocessamentos',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    startedAt: timestamptz('iniciado_em').notNull().defaultNow(),
    finishedAt: timestamptz('finalizado_em'),
    status: ingestionStatus('status').notNull().default('em_andamento'),
    read: integer('lidas').notNull().default(0),
    recreated: integer('recriadas').notNull().default(0),
    changed: integer('alteradas').notNull().default(0),
    unchanged: integer('inalteradas').notNull().default(0),
    error: text('erro'),
  },
  (t) => [
    check('finalizado_em_conforme_status', sql`(${t.status} = 'em_andamento') = (${t.finishedAt} is null)`),
    check('finalizado_apos_inicio', sql`${t.finishedAt} >= ${t.startedAt}`),
    check('erro_somente_em_falha', sql`(${t.status} = 'falha') = (${t.error} is not null)`),
  ],
);

export const oportunidadesRaw = pgTable('oportunidades_bruto', {
  wpId: integer('wp_id').primaryKey(),
  payload: jsonb('payload').notNull(),
  hash: text('hash').notNull(),
  collectedAt: timestamptz('coletado_em').notNull().defaultNow(),
  ingestionId: integer('ingestao_id')
    .notNull()
    .references(() => oportunidadesIngestions.id, { onDelete: 'restrict' }),
});

export const oportunidades = pgTable(
  'oportunidades',
  {
    id: integer('id')
      .primaryKey()
      .references(() => oportunidadesRaw.wpId, { onDelete: 'cascade' }),
    title: text('titulo').notNull(),
    link: text('link').notNull(),
    publishedAt: timestamptz('publicada_em').notNull(),
    modifiedAt: timestamptz('modificada_em').notNull(),
    contentHtml: text('conteudo_html').notNull(),
    createdAt: timestamptz('criado_em').notNull().defaultNow(),
    updatedAt: timestamptz('atualizado_em').notNull().defaultNow(),
    removedAt: timestamptz('removida_em'),
  },
  (t) => [check('atualizado_apos_criado', sql`${t.updatedAt} >= ${t.createdAt}`)],
);
