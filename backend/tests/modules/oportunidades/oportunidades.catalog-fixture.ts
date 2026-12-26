import { after, before } from 'node:test';
import { Pool } from 'pg';
import { sql } from 'drizzle-orm';
import {
  createCatalog,
  type Catalog,
  type CatalogDocument,
  type CatalogOpportunity,
  type CatalogUniversity,
} from '../../../src/modules/oportunidades/oportunidades.catalog.ts';
import { enableReadOnlyLogin } from '../../../src/modules/oportunidades/oportunidades.mcp-setup.ts';
import { db } from '../../../src/shared/db.ts';
import { useTestDatabase } from '../../support/test-database.ts';

export type CatalogData = {
  today: string;
  opportunities: CatalogOpportunity[];
  documents: CatalogDocument[];
  universities: CatalogUniversity[];
};

const SCHEMA = 'catalogo_teste';
const VIEWS = ['oportunidades_ia', 'editais_ia', 'universidades_ia'] as const;

export function useCatalogDatabase(): (data: CatalogData) => Promise<Catalog> {
  let pool: Pool;
  useTestDatabase();

  before(async () => {
    const url = process.env.READONLY_DATABASE_URL ?? '';
    await enableReadOnlyLogin(url);
    await db.execute(sql.raw(`drop schema if exists ${SCHEMA} cascade; create schema ${SCHEMA}`));
    for (const view of VIEWS) {
      await db.execute(sql.raw(`create table ${SCHEMA}.${view} (like public.${view} including comments)`));
    }
    await db.execute(
      sql.raw(`grant usage on schema ${SCHEMA} to sia_leitura; grant select on all tables in schema ${SCHEMA} to sia_leitura`),
    );
    pool = new Pool({ connectionString: url, max: 2, options: `-c search_path=${SCHEMA}` });
  });

  after(async () => {
    await pool.end();
  });

  return async ({ today, opportunities, documents, universities }) => {
    const rowsOf = { oportunidades_ia: opportunities, editais_ia: documents, universidades_ia: universities };
    for (const view of VIEWS) {
      const table = sql.raw(`${SCHEMA}.${view}`);
      await db.execute(sql`truncate ${table}`);
      await db.execute(
        sql`insert into ${table} select * from json_populate_recordset(null::${table}, ${JSON.stringify(rowsOf[view])}::json)`,
      );
    }
    return createCatalog(pool, () => today);
  };
}
