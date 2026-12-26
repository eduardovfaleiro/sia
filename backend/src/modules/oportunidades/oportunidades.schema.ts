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
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { AUDIENCE_VALUES, SCHOLARSHIP_VALUES } from './oportunidades.details.ts';
import { KIND_VALUES, LANGUAGE_VALUES, PROGRAM_VALUES, PUBLICATION_KIND_VALUES } from './oportunidades.ficha.ts';
import { PUBLICATION_SOURCES } from './oportunidades.source.ts';
import type { Continent } from '../universidades/index.ts';
import type { Ficha } from './oportunidades.ficha.ts';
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
    isResult: boolean('eh_resultado').notNull().default(false),
    principalId: integer('principal_id').references((): AnyPgColumn => oportunidadesRaw.id, { onDelete: 'set null' }),
  },
  (t) => [
    check('atualizado_apos_criado', sql`${t.updatedAt} >= ${t.createdAt}`),
    check('principal_e_outra_publicacao', sql`${t.principalId} <> ${t.id}`),
  ],
);

export const scholarshipStatus = pgEnum('situacao_bolsa', SCHOLARSHIP_VALUES);
export const audienceGroup = pgEnum('publico_alvo', AUDIENCE_VALUES);

export const publicationKind = pgEnum('tipo_publicacao', PUBLICATION_KIND_VALUES);
export const opportunityKind = pgEnum('tipo_oportunidade', KIND_VALUES);
export const exchangeProgram = pgEnum('programa', PROGRAM_VALUES);
export const courseLanguage = pgEnum('idioma', LANGUAGE_VALUES);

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
    publicationKind: publicationKind('tipo_publicacao'),
    kind: opportunityKind('tipo'),
    program: exchangeProgram('programa'),
    ufscSelection: boolean('selecao_ufsc'),
    opensAt: date('abre_em', { mode: 'string' }),
    deadlineEvidence: text('prazo_trecho'),
    languages: courseLanguage('idiomas').array(),
    online: boolean('online'),
    summary: text('resumo'),
    benefits: text('beneficios').array(),
    eligibility: text('quem_pode'),
    eligibleCourses: text('cursos_aceitos').array(),
    steps: text('passos').array(),
    vacancies: integer('vagas'),
    contact: text('contato'),
    applyUrl: text('inscricao_url'),
    sourcesHash: text('hash_fontes'),
  },
  (t) => [
    check('paises_em_codigo_iso', sql`array_to_string(${t.countries}, ',') ~ '^([A-Z]{2}(,[A-Z]{2})*)?$'`),
    check(
      'ficha_v2_completa',
      sql`${t.schemaVersion} <> 'v2' or (${t.publicationKind} is not null and ${t.summary} is not null)`,
    ),
  ],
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

export const instagramStatus = pgEnum('situacao_instagram', ['preparando', 'publicando', 'publicada', 'falha']);

export const instagramPosts = pgTable(
  'oportunidades_instagram',
  {
    opportunityId: integer('oportunidade_id')
      .primaryKey()
      .references(() => oportunidadesRaw.id, { onDelete: 'cascade' }),
    status: instagramStatus('situacao').notNull(),
    startedAt: timestamptz('iniciada_em').notNull().defaultNow(),
    publishedAt: timestamptz('publicada_em'),
    mediaId: text('midia_id'),
    error: text('erro'),
  },
  (t) => [
    check('publicada_com_midia', sql`(${t.status} = 'publicada') = (${t.mediaId} is not null)`),
    check('publicada_com_data', sql`(${t.status} = 'publicada') = (${t.publishedAt} is not null)`),
    check('erro_somente_em_falha', sql`(${t.status} = 'falha') = (${t.error} is not null)`),
  ],
);

export const instagramNotices = pgTable(
  'oportunidades_instagram_avisos',
  {
    deadline: date('prazo', { mode: 'string' }).notNull(),
    daysBefore: integer('dias_antes').notNull(),
    startedAt: timestamptz('iniciado_em').notNull().defaultNow(),
    mediaId: text('midia_id'),
  },
  (t) => [primaryKey({ columns: [t.deadline, t.daysBefore] })],
);

export const sinterInstagramStatus = pgEnum('situacao_post_instagram', ['adicionada', 'repetida', 'irrelevante']);

export const sinterInstagramPosts = pgTable(
  'oportunidades_sinter_instagram',
  {
    id: integer('id').primaryKey().generatedByDefaultAsIdentity(),
    mediaId: text('midia_id').notNull().unique(),
    link: text('link').notNull(),
    caption: text('legenda').notNull(),
    publishedAt: timestamptz('publicado_em').notNull(),
    analyzedAt: timestamptz('analisado_em').notNull().defaultNow(),
    status: sinterInstagramStatus('situacao').notNull(),
    opportunityId: integer('oportunidade_id').references(() => oportunidadesRaw.id, { onDelete: 'cascade' }),
    comparedUntil: timestamptz('comparada_ate'),
  },
  (t) => [check('oportunidade_exceto_irrelevante', sql`(${t.status} = 'irrelevante') = (${t.opportunityId} is null)`)],
);

export type OpportunitySource = {
  tipo: 'publicacao' | 'edital' | 'retificacao';
  titulo: string;
  url: string;
  texto_disponivel: boolean;
};

export const oportunidadesAi = pgView('oportunidades_ia', {
  id: integer('id').notNull(),
  title: text('titulo').notNull(),
  kind: text('tipo').$type<NonNullable<Ficha['kind']> | 'nao_processadas'>().notNull(),
  summary: text('resumo'),
  link: text('link').notNull(),
  publishedAt: date('publicada_em', { mode: 'string' }).notNull(),
  opensAt: date('abre_em', { mode: 'string' }),
  deadline: date('prazo', { mode: 'string' }),
  deadlineEvidence: text('prazo_trecho'),
  status: text('situacao').$type<OportunidadeStatus>().notNull(),
  countries: text('paises').array(),
  scholarship: text('bolsa').$type<OportunidadeScholarship>(),
  audience: text('publico').array().$type<OportunidadeAudience[]>(),
  program: text('programa').$type<NonNullable<Ficha['program']>>(),
  ufscSelection: boolean('selecao_ufsc'),
  languages: text('idiomas').array().$type<Ficha['languages']>(),
  online: boolean('online'),
  benefits: text('beneficios').array(),
  eligibility: text('quem_pode'),
  eligibleCourses: text('cursos_aceitos').array(),
  steps: text('passos').array(),
  vacancies: integer('vagas'),
  contact: text('contato'),
  applyUrl: text('inscricao_url'),
  sources: jsonb('fontes').$type<OpportunitySource[]>().notNull(),
  text: text('texto').notNull(),
}).existing();

export const editaisAi = pgView('editais_ia', {
  opportunityId: integer('oportunidade_id').notNull(),
  documentId: integer('documento_id').notNull(),
  title: text('titulo').notNull(),
  url: text('url').notNull(),
  text: text('texto').notNull(),
}).existing();

export const universidadesAi = pgView('universidades_ia', {
  id: integer('id').notNull(),
  institution: text('instituicao').notNull(),
  country: text('pais').notNull(),
  continent: text('continente').$type<Continent>().notNull(),
  area: text('area'),
  website: text('site'),
  startsAt: date('inicio', { mode: 'string' }),
  endsAt: date('termino', { mode: 'string' }),
  notes: text('observacoes'),
  acceptsExchange: boolean('aceita_intercambio').notNull(),
  location: text('localizacao'),
}).existing();
