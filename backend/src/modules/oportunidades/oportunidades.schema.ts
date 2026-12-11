import { sql } from 'drizzle-orm';
import { check, integer, jsonb, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

// Os nomes das colunas ficam em camelCase aqui e viram snake_case no banco
// (opção `casing: 'snake_case'` em src/shared/db.ts e drizzle.config.ts).

const timestamptz = () => timestamp({ withTimezone: true });

export const statusIngestao = pgEnum('status_ingestao', ['em_andamento', 'sucesso', 'falha']);

/** Uma linha por execução do job de ingestão: serve para monitorar o pipeline. */
export const oportunidadesIngestoes = pgTable(
  'oportunidades_ingestoes',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    iniciadaEm: timestamptz().notNull().defaultNow(),
    finalizadaEm: timestamptz(),
    status: statusIngestao().notNull().default('em_andamento'),
    recebidas: integer().notNull().default(0),
    novas: integer().notNull().default(0),
    atualizadas: integer().notNull().default(0),
    inalteradas: integer().notNull().default(0),
    removidas: integer().notNull().default(0),
    erro: text(),
  },
  (t) => [
    // Execução em andamento não tem fim; execução terminada (sucesso ou falha) tem.
    check('finalizada_em_conforme_status', sql`(${t.status} = 'em_andamento') = (${t.finalizadaEm} is null)`),
    check('finalizada_apos_inicio', sql`${t.finalizadaEm} >= ${t.iniciadaEm}`),
    check('erro_somente_em_falha', sql`(${t.status} = 'falha') = (${t.erro} is not null)`),
  ],
);

/** Camada bruta: o último JSON de cada post, exatamente como veio do WordPress. */
export const oportunidadesBruto = pgTable('oportunidades_bruto', {
  wpId: integer().primaryKey(),
  payload: jsonb().notNull(),
  /** Hash do payload: se não mudou, a ingestão não regrava nada. */
  hash: text().notNull(),
  coletadoEm: timestamptz().notNull().defaultNow(),
  /** Qual execução gravou este payload (linhagem). */
  ingestaoId: integer()
    .notNull()
    .references(() => oportunidadesIngestoes.id, { onDelete: 'restrict' }),
});

/** Camada limpa: o que a API e a interface leem. */
export const oportunidades = pgTable(
  'oportunidades',
  {
    /** Mesmo ID do WordPress e do bruto. */
    id: integer()
      .primaryKey()
      .references(() => oportunidadesBruto.wpId, { onDelete: 'cascade' }),
    titulo: text().notNull(),
    link: text().notNull(),
    /** Quando a UFSC publicou. */
    publicadaEm: timestamptz().notNull(),
    /** Quando a UFSC editou o post pela última vez. */
    modificadaEm: timestamptz().notNull(),
    conteudoHtml: text().notNull(),
    /** Quando a oportunidade apareceu neste banco pela primeira vez. */
    criadoEm: timestamptz().notNull().defaultNow(),
    atualizadoEm: timestamptz().notNull().defaultNow(),
    /** Soft delete: preenchido quando o post some do WordPress; volta a nulo se ele reaparecer. */
    removidaEm: timestamptz(),
  },
  (t) => [check('atualizado_apos_criado', sql`${t.atualizadoEm} >= ${t.criadoEm}`)],
);
