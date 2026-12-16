import { Pool } from 'pg';
import type { Express } from 'express';
import { createMcpHttpApp } from './modules/oportunidades/oportunidades.mcp-remote.ts';
import { loadSnapshot, reuseFor } from './modules/oportunidades/oportunidades.snapshot.ts';
import { requiredEnv, requiredList, requiredPositiveNumber } from './shared/env.ts';

const SNAPSHOT_MAX_AGE_MS = 10 * 60_000;

export type RemoteMcp = { app: Express; close: () => Promise<void> };

export function createRemoteMcpFromEnv(): RemoteMcp {
  const pool = new Pool({
    connectionString: requiredEnv('READONLY_DATABASE_URL'),
    max: 1,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', (error) => console.error('Erro inesperado no pool só de leitura:', error));

  const app = createMcpHttpApp({
    getSnapshot: reuseFor(() => loadSnapshot(pool), SNAPSHOT_MAX_AGE_MS),
    requestsPerMinute: requiredPositiveNumber('MCP_REQUESTS_PER_MINUTE'),
    allowedHosts: requiredList('MCP_ALLOWED_HOSTS'),
    trustProxy: process.env.MCP_TRUST_PROXY ? requiredPositiveNumber('MCP_TRUST_PROXY') : false,
  });

  return { app, close: () => pool.end() };
}
