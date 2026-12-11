import { sql } from 'drizzle-orm';
import { check, integer, jsonb, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

// O código usa nomes em inglês; o banco usa nomes em português. Cada coluna declara o nome
// que tem no banco (ex.: `title: text('titulo')`).

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const ingestionStatus = pgEnum('status_ingestao', ['em_andamento', 'sucesso', 'falha']);

/** Uma linha por execução do job de ingestão: serve para monitorar o pipeline. */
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
    error: text('erro'),
  },
  (t) => [
    // Execução em andamento não tem fim; execução terminada (sucesso ou falha) tem.
    check('finalizada_em_conforme_status', sql`(${t.status} = 'em_andamento') = (${t.finishedAt} is null)`),
    check('finalizada_apos_inicio', sql`${t.finishedAt} >= ${t.startedAt}`),
    check('erro_somente_em_falha', sql`(${t.status} = 'falha') = (${t.error} is not null)`),
  ],
);

/** Camada bruta: o último JSON de cada post, exatamente como veio do WordPress. */
export const oportunidadesRaw = pgTable('oportunidades_bruto', {
  wpId: integer('wp_id').primaryKey(),
  payload: jsonb('payload').notNull(),
  /** Hash do payload: se não mudou, a ingestão não regrava nada. */
  hash: text('hash').notNull(),
  collectedAt: timestamptz('coletado_em').notNull().defaultNow(),
  /** Qual execução gravou este payload (linhagem). */
  ingestionId: integer('ingestao_id')
    .notNull()
    .references(() => oportunidadesIngestions.id, { onDelete: 'restrict' }),
});

/** Camada limpa: o que a API e a interface leem. */
export const oportunidades = pgTable(
  'oportunidades',
  {
    /** Mesmo ID do WordPress e do bruto. */
    id: integer('id')
      .primaryKey()
      .references(() => oportunidadesRaw.wpId, { onDelete: 'cascade' }),
    title: text('titulo').notNull(),
    link: text('link').notNull(),
    /** Quando a UFSC publicou. */
    publishedAt: timestamptz('publicada_em').notNull(),
    /** Quando a UFSC editou o post pela última vez. */
    modifiedAt: timestamptz('modificada_em').notNull(),
    contentHtml: text('conteudo_html').notNull(),
    /** Quando a oportunidade apareceu neste banco pela primeira vez. */
    createdAt: timestamptz('criado_em').notNull().defaultNow(),
    updatedAt: timestamptz('atualizado_em').notNull().defaultNow(),
    /** Soft delete: preenchido quando o post some do WordPress; volta a nulo se ele reaparecer. */
    removedAt: timestamptz('removida_em'),
  },
  (t) => [check('atualizado_apos_criado', sql`${t.updatedAt} >= ${t.createdAt}`)],
);
