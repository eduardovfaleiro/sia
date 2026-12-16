import { Pool } from 'pg';
import { createMcpHttpApp } from './modules/oportunidades/oportunidades.mcp-remote.ts';
import { loadSnapshot, reuseFor } from './modules/oportunidades/oportunidades.snapshot.ts';
import { requiredEnv, requiredList, requiredPort, requiredPositiveNumber } from './shared/env.ts';

const SNAPSHOT_MAX_AGE_MS = 10 * 60_000;

const url = requiredEnv('READONLY_DATABASE_URL');
const port = requiredPort('MCP_PORT');
const requestsPerMinute = requiredPositiveNumber('MCP_REQUESTS_PER_MINUTE');
const allowedHosts = requiredList('MCP_ALLOWED_HOSTS');
const trustProxy = process.env.MCP_TRUST_PROXY ? requiredPositiveNumber('MCP_TRUST_PROXY') : false;

const pool = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 5_000 });
pool.on('error', (error) => console.error('Erro inesperado no pool só de leitura:', error));

const app = createMcpHttpApp({
  getSnapshot: reuseFor(() => loadSnapshot(pool), SNAPSHOT_MAX_AGE_MS),
  requestsPerMinute,
  allowedHosts,
  trustProxy,
});

const server = app.listen(port, () => console.log(`Servidor MCP remoto do sia em http://localhost:${port}/mcp`));

function shutdown() {
  server.close(() => void pool.end());
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
