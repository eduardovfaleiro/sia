import type { Pool, QueryResultRow } from 'pg';
import { brasiliaToday } from './oportunidades.calendar.ts';
import { readViewDocs, type ViewDocs } from './oportunidades.mcp.ts';

export type CatalogSource = { tipo: string; titulo: string; url: string; texto_disponivel: boolean };

export type CatalogListing = {
  id: number;
  titulo: string;
  tipo: string;
  publicada_em: string;
  prazo: string | null;
  situacao: string;
  paises: string[] | null;
  bolsa: string | null;
  publico: string[] | null;
  programa: string | null;
  selecao_ufsc: boolean | null;
};

export type CatalogOpportunity = CatalogListing & {
  resumo: string | null;
  link: string;
  abre_em: string | null;
  prazo_trecho: string | null;
  idiomas: string[] | null;
  online: boolean | null;
  beneficios: string[] | null;
  quem_pode: string | null;
  cursos_aceitos: string[] | null;
  passos: string[] | null;
  vagas: number | null;
  contato: string | null;
  inscricao_url: string | null;
  fontes: CatalogSource[] | null;
  texto: string;
};

export type CatalogEdition = Pick<
  CatalogOpportunity,
  'id' | 'titulo' | 'programa' | 'publicada_em' | 'abre_em' | 'prazo'
>;

export type CatalogDocument = {
  documento_id: number;
  oportunidade_id: number;
  titulo: string;
  url: string;
  texto: string;
};

export type CatalogUniversity = {
  id: number;
  instituicao: string;
  pais: string | null;
  continente: string | null;
  area: string | null;
  site: string | null;
  inicio: string | null;
  termino: string | null;
  observacoes: string | null;
  aceita_intercambio: boolean | null;
  localizacao: string | null;
};

export type ListFilters = {
  situacao?: string[];
  tipo?: string[];
  pais?: string;
  bolsa?: string;
  programa?: string;
  selecao_ufsc?: boolean;
  publicada_desde?: string;
};

export type UniversityFilters = { pais?: string; aceita_intercambio?: boolean; busca?: string };

export type PageOf<T> = { found: number; total: number; rows: T[] };
type PageRequest = { page: number; pageSize: number };

export type Catalog = {
  today: () => string;
  docs: () => Promise<ViewDocs>;
  list: (filters: ListFilters, request: PageRequest & { undatedSince: string | null }) => Promise<PageOf<CatalogListing>>;
  read: (ids: number[]) => Promise<CatalogOpportunity[]>;
  editions: (programs: string[]) => Promise<CatalogEdition[]>;
  documentsOf: (ids: number[]) => Promise<Omit<CatalogDocument, 'titulo' | 'texto'>[]>;
  readDocument: (id: number) => Promise<CatalogDocument | null>;
  listUniversities: (
    filters: UniversityFilters,
    request: PageRequest & { notesUpTo: number },
  ) => Promise<PageOf<CatalogUniversity>>;
};

const LIST_OPPORTUNITIES = `
  with encontradas as materialized (
    select id, titulo, tipo, publicada_em, prazo, situacao, paises, bolsa, publico, programa, selecao_ufsc,
           ($8::date is null or situacao = 'aberta' or (situacao <> 'encerrada' and publicada_em >= $8::date)) as visivel
    from oportunidades_ia
    where ($1::text[] is null or situacao = any($1::text[]))
      and ($2::text[] is null or tipo = any($2::text[]))
      and ($3::text is null or $3::text = any(paises))
      and ($4::text is null or bolsa = $4::text)
      and ($5::text is null or programa = $5::text)
      and ($6::boolean is null or selecao_ufsc = $6::boolean)
      and ($7::date is null or publicada_em >= $7::date)
  ), pagina as (
    select id, titulo, tipo, publicada_em, prazo, situacao, paises, bolsa, publico, programa, selecao_ufsc,
           row_number() over (
             order by (situacao = 'aberta') desc, case when situacao = 'aberta' then prazo end, publicada_em desc, id desc
           ) as posicao
    from encontradas
    where visivel
    order by posicao
    limit $9::bigint offset $10::bigint
  )
  select (select count(*)::int from encontradas) as found,
         (select count(*)::int from encontradas where visivel) as total,
         (select coalesce(json_agg(to_jsonb(pagina) - 'posicao' order by posicao), '[]') from pagina) as rows`;

const READ_OPPORTUNITIES = `
  select id, titulo, tipo, resumo, link, publicada_em::text as publicada_em, abre_em::text as abre_em,
         prazo::text as prazo, prazo_trecho, situacao, paises, bolsa, publico, programa, selecao_ufsc, idiomas,
         online, beneficios, quem_pode, cursos_aceitos, passos, vagas, contato, inscricao_url, fontes, texto
  from oportunidades_ia
  where id = any($1::bigint[])`;

const READ_EDITIONS = `
  select id, titulo, programa, publicada_em::text as publicada_em, abre_em::text as abre_em, prazo::text as prazo
  from oportunidades_ia
  where programa = any($1::text[])`;

const FIND_DOCUMENTS = `
  select documento_id, oportunidade_id, url
  from editais_ia
  where oportunidade_id = any($1::bigint[])
  order by documento_id`;

const READ_DOCUMENT = `
  select documento_id, oportunidade_id, titulo, url, texto
  from editais_ia
  where documento_id = $1::bigint
  order by oportunidade_id
  limit 1`;

const withoutAccents = (column: string) =>
  `lower(regexp_replace(normalize(coalesce(${column}, ''), NFD), '[\\u0300-\\u036f]', '', 'g'))`;

const LIST_UNIVERSITIES = `
  with encontradas as materialized (
    select *
    from universidades_ia
    where ($1::text is null or pais = $1::text)
      and ($2::boolean is null or aceita_intercambio = $2::boolean)
      and ($3::text is null
           or strpos(${withoutAccents('instituicao')}, $3::text) > 0
           or strpos(${withoutAccents('area')}, $3::text) > 0)
  ), pagina as (
    select id, instituicao, pais, continente, area, site, inicio, termino, aceita_intercambio, localizacao,
           case when (select count(*) from encontradas) <= $4::int then observacoes end as observacoes,
           row_number() over (order by pais, instituicao, id) as posicao
    from encontradas
    order by posicao
    limit $5::bigint offset $6::bigint
  )
  select (select count(*)::int from encontradas) as found,
         (select count(*)::int from encontradas) as total,
         (select coalesce(json_agg(to_jsonb(pagina) - 'posicao' order by posicao), '[]') from pagina) as rows`;

function foldText(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function once<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () => {
    loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    });
    return loaded;
  };
}

export function createCatalog(pool: Pool, today: () => string = () => brasiliaToday(new Date())): Catalog {
  const query = async <Row extends QueryResultRow>(text: string, values: unknown[]) =>
    (await pool.query<Row>(text, values)).rows;
  const queryPage = async <T>(text: string, values: unknown[]) => {
    const [page] = await query<PageOf<T>>(text, values);
    if (!page) throw new Error('A consulta paginada não devolveu nenhuma linha');
    return page;
  };

  return {
    today,
    docs: once(() => readViewDocs(pool)),
    list: (filters, { undatedSince, page, pageSize }) =>
      queryPage(LIST_OPPORTUNITIES, [
        filters.situacao,
        filters.tipo,
        filters.pais,
        filters.bolsa,
        filters.programa,
        filters.selecao_ufsc,
        filters.publicada_desde,
        undatedSince,
        pageSize,
        (page - 1) * pageSize,
      ]),
    read: async (ids) => {
      const found = new Map((await query<CatalogOpportunity>(READ_OPPORTUNITIES, [ids])).map((row) => [row.id, row]));
      return ids.flatMap((id) => found.get(id) ?? []);
    },
    editions: async (programs) => (programs.length > 0 ? query(READ_EDITIONS, [programs]) : []),
    documentsOf: (ids) => query(FIND_DOCUMENTS, [ids]),
    readDocument: async (id) => (await query<CatalogDocument>(READ_DOCUMENT, [id]))[0] ?? null,
    listUniversities: (filters, { notesUpTo, page, pageSize }) =>
      queryPage(LIST_UNIVERSITIES, [
        filters.pais,
        filters.aceita_intercambio,
        filters.busca && foldText(filters.busca),
        notesUpTo,
        pageSize,
        (page - 1) * pageSize,
      ]),
  };
}
