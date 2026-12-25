import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  pgView,
  primaryKey,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { AUDIENCE_VALUES, SCHOLARSHIP_VALUES } from './oportunidades.details.ts';
import { PUBLICATION_SOURCES } from './oportunidades.source.ts';
import type { OportunidadeAudience, OportunidadeScholarship, OportunidadeStatus } from './oportunidades.types.ts';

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

export const publicationSource = pgEnum('origem_publicacao', PUBLICATION_SOURCES);

export const oportunidadesRaw = pgTable(
  'oportunidades_bruto',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity({ startWith: 10001 }),
    source: publicationSource('origem').notNull(),
    wpId: integer('wp_id').notNull(),
    payload: jsonb('payload').notNull(),
    hash: text('hash').notNull(),
    collectedAt: timestamptz('coletado_em').notNull().defaultNow(),
    ingestionId: integer('ingestao_id')
      .notNull()
      .references(() => oportunidadesIngestions.id, { onDelete: 'restrict' }),
  },
  (t) => [unique('oportunidades_bruto_origem_wp_id_unique').on(t.source, t.wpId)],
);

export const oportunidades = pgTable(
  'oportunidades',
  {
    id: integer('id')
      .primaryKey()
      .references(() => oportunidadesRaw.id, { onDelete: 'cascade' }),
    title: text('titulo').notNull(),
    link: text('link').notNull(),
    publishedAt: timestamptz('publicada_em').notNull(),
    modifiedAt: timestamptz('modificada_em').notNull(),
    contentHtml: text('conteudo_html').notNull(),
    contentText: text('conteudo_texto').notNull().default(''),
    createdAt: timestamptz('criado_em').notNull().defaultNow(),
    updatedAt: timestamptz('atualizado_em').notNull().defaultNow(),
    removedAt: timestamptz('removida_em'),
  },
  (t) => [check('atualizado_apos_criado', sql`${t.updatedAt} >= ${t.createdAt}`)],
);

export const scholarshipStatus = pgEnum('situacao_bolsa', SCHOLARSHIP_VALUES);
export const audienceGroup = pgEnum('publico_alvo', AUDIENCE_VALUES);

export const oportunidadesDetails = pgTable(
  'oportunidades_fichas',
  {
    opportunityId: integer('oportunidade_id')
      .primaryKey()
      .references(() => oportunidadesRaw.id, { onDelete: 'cascade' }),
    countries: text('paises').array().notNull().default(sql`'{}'::text[]`),
    deadline: date('prazo', { mode: 'string' }),
    scholarship: scholarshipStatus('bolsa').notNull(),
    audience: audienceGroup('publico').array().notNull().default(sql`'{}'::publico_alvo[]`),
    schemaVersion: text('versao_ficha').notNull(),
    model: text('modelo').notNull(),
    rawHash: text('hash_bruto').notNull(),
    extractedAt: timestamptz('extraida_em').notNull().defaultNow(),
  },
  (t) => [check('paises_em_codigo_iso', sql`array_to_string(${t.countries}, ',') ~ '^([A-Z]{2}(,[A-Z]{2})*)?$'`)],
);

export const documentStatus = pgEnum('situacao_documento', ['disponivel', 'indisponivel']);

export const oportunidadesDocuments = pgTable(
  'oportunidades_documentos',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    url: text('url').notNull().unique(),
    hash: text('hash'),
    text: text('texto'),
    status: documentStatus('situacao').notNull(),
    reason: text('motivo'),
    checkedAt: timestamptz('verificado_em').notNull().defaultNow(),
    updatedAt: timestamptz('atualizado_em').notNull().defaultNow(),
  },
  (t) => [
    check('disponivel_com_texto_e_hash', sql`${t.status} <> 'disponivel' or (${t.text} is not null and ${t.hash} is not null)`),
    check('motivo_somente_em_indisponivel', sql`(${t.status} = 'indisponivel') = (${t.reason} is not null)`),
  ],
);

export const oportunidadesDocumentLinks = pgTable(
  'oportunidades_documentos_vinculos',
  {
    opportunityId: integer('oportunidade_id')
      .notNull()
      .references(() => oportunidadesRaw.id, { onDelete: 'cascade' }),
    documentId: integer('documento_id')
      .notNull()
      .references(() => oportunidadesDocuments.id, { onDelete: 'cascade' }),
    title: text('titulo').notNull(),
  },
  (t) => [primaryKey({ columns: [t.opportunityId, t.documentId] })],
);

export const oportunidadesAi = pgView('oportunidades_ia', {
  id: integer('id').notNull(),
  title: text('titulo').notNull(),
  link: text('link').notNull(),
  publishedAt: date('publicada_em', { mode: 'string' }).notNull(),
  deadline: date('prazo', { mode: 'string' }),
  status: text('situacao').$type<OportunidadeStatus>().notNull(),
  countries: text('paises').array(),
  scholarship: text('bolsa').$type<OportunidadeScholarship>(),
  audience: text('publico').array().$type<OportunidadeAudience[]>(),
}).existing();
