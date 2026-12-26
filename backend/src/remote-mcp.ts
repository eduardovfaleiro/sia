import { Pool } from 'pg';
import type { Express } from 'express';
import { createCatalog } from './modules/oportunidades/oportunidades.catalog.ts';
import { createMcpHttpApp } from './modules/oportunidades/oportunidades.mcp-remote.ts';
import { requiredEnv, requiredList, requiredPositiveNumber } from './shared/env.ts';

const MAX_CONNECTIONS = 3;
const QUERY_TIMEOUT_MS = 8_000;

export type RemoteMcp = { app: Express; close: () => Promise<void> };

export function createRemoteMcpFromEnv(): RemoteMcp {
  const pool = new Pool({
    connectionString: requiredEnv('READONLY_DATABASE_URL'),
    max: MAX_CONNECTIONS,
    connectionTimeoutMillis: 5_000,
    query_timeout: QUERY_TIMEOUT_MS,
  });
  pool.on('error', (error) => console.error('Erro inesperado no pool só de leitura:', error));

  const app = createMcpHttpApp({
    catalog: createCatalog(pool),
    requestsPerMinute: requiredPositiveNumber('MCP_REQUESTS_PER_MINUTE'),
    allowedHosts: requiredList('MCP_ALLOWED_HOSTS'),
    trustProxy: process.env.MCP_TRUST_PROXY ? requiredPositiveNumber('MCP_TRUST_PROXY') : false,
  });

  return { app, close: () => pool.end() };
}
