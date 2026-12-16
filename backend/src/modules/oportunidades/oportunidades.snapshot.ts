import type { Pool } from 'pg';
import { readViewDocs, type ColumnDoc } from './oportunidades.mcp.ts';

export type SnapshotEntry = {
  id: number;
  titulo: string;
  publicada_em: string;
  prazo: string | null;
  situacao: string;
  paises: string[] | null;
  bolsa: string | null;
  publico: string[] | null;
};

export type SnapshotText = { id: number; titulo: string; link: string; texto: string };

export type Snapshot = {
  today: string;
  generatedAt: string;
  viewDescription: string | null;
  columns: ColumnDoc[];
  entries: SnapshotEntry[];
  texts: Map<number, SnapshotText>;
};

type SnapshotRow = SnapshotEntry & { link: string; texto: string };

export async function loadSnapshot(pool: Pool): Promise<Snapshot> {
  const client = await pool.connect();
  try {
    await client.query('begin isolation level repeatable read read only');
    const clock = await client.query<{ today: string; generated_at: string }>(
      `select (now() at time zone 'America/Sao_Paulo')::date::text as today,
              to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI') as generated_at`,
    );
    const { rows } = await client.query<SnapshotRow>(
      `select id, titulo, link, publicada_em::text as publicada_em, prazo::text as prazo,
              situacao, paises, bolsa, publico, texto
       from oportunidades_ia
       order by publicada_em desc, id desc`,
    );
    const docs = await readViewDocs(client);

    return {
      today: clock.rows[0]?.today ?? '',
      generatedAt: clock.rows[0]?.generated_at ?? '',
      viewDescription: docs.view,
      columns: docs.columns,
      entries: rows.map(({ link: _link, texto: _texto, ...entry }) => entry),
      texts: new Map(rows.map(({ id, titulo, link, texto }) => [id, { id, titulo, link, texto }])),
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
