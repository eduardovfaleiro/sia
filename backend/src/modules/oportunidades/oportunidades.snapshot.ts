import type { Pool } from 'pg';
import { readViewDocs, type ColumnDoc } from './oportunidades.mcp.ts';

export type SnapshotSource = { tipo: string; titulo: string; url: string; texto_disponivel: boolean };

export type SnapshotOpportunity = {
  id: number;
  titulo: string;
  tipo: string;
  resumo: string | null;
  link: string;
  publicada_em: string;
  abre_em: string | null;
  prazo: string | null;
  prazo_trecho: string | null;
  situacao: string;
  paises: string[] | null;
  bolsa: string | null;
  publico: string[] | null;
  programa: string | null;
  selecao_ufsc: boolean | null;
  idiomas: string[] | null;
  online: boolean | null;
  beneficios: string[] | null;
  quem_pode: string | null;
  cursos_aceitos: string[] | null;
  passos: string[] | null;
  vagas: number | null;
  contato: string | null;
  inscricao_url: string | null;
  fontes: SnapshotSource[] | null;
  texto: string;
};

export type SnapshotDocument = {
  documento_id: number;
  oportunidade_id: number;
  titulo: string;
  url: string;
  texto: string;
};

export type SnapshotUniversity = {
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

export type Snapshot = {
  today: string;
  generatedAt: string;
  viewDescription: string | null;
  columns: ColumnDoc[];
  opportunities: Map<number, SnapshotOpportunity>;
  documents: SnapshotDocument[];
  universities: SnapshotUniversity[];
};

export async function loadSnapshot(pool: Pool): Promise<Snapshot> {
  const client = await pool.connect();
  try {
    await client.query('begin isolation level repeatable read read only');
    const clock = await client.query<{ today: string; generated_at: string }>(
      `select (now() at time zone 'America/Sao_Paulo')::date::text as today,
              to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI') as generated_at`,
    );
    const opportunities = await client.query<SnapshotOpportunity>(
      `select id, titulo, tipo, resumo, link, publicada_em::text as publicada_em, abre_em::text as abre_em,
              prazo::text as prazo, prazo_trecho, situacao, paises, bolsa, publico, programa, selecao_ufsc, idiomas,
              online, beneficios, quem_pode, cursos_aceitos, passos, vagas, contato, inscricao_url, fontes, texto
       from oportunidades_ia
       order by publicada_em desc, id desc`,
    );
    const documents = await client.query<SnapshotDocument>(
      `select documento_id, oportunidade_id, titulo, url, texto
       from editais_ia
       order by documento_id, oportunidade_id`,
    );
    const universities = await client.query<SnapshotUniversity>(
      `select id, instituicao, pais, continente, area, site, inicio::text as inicio, termino::text as termino,
              observacoes, aceita_intercambio, localizacao::text as localizacao
       from universidades_ia
       order by pais, instituicao, id`,
    );
    const docs = await readViewDocs(client);

    return {
      today: clock.rows[0]?.today ?? '',
      generatedAt: clock.rows[0]?.generated_at ?? '',
      viewDescription: docs.view,
      columns: docs.columns,
      opportunities: new Map(opportunities.rows.map((opportunity) => [opportunity.id, opportunity])),
      documents: documents.rows,
      universities: universities.rows,
    };
  } finally {
    await client.query('rollback').catch(() => undefined);
    client.release();
  }
}

export function reuseFor<T>(load: () => Promise<T>, maxAgeMs: number, now: () => number = Date.now): () => Promise<T> {
  let cached: { value: Promise<T>; loadedAt: number } | undefined;

  return () => {
    if (cached && now() - cached.loadedAt < maxAgeMs) return cached.value;

    const value = load();
    const entry = { value, loadedAt: now() };
    cached = entry;
    value.catch(() => {
      if (cached === entry) cached = undefined;
    });
    return value;
  };
}
