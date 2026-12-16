import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { Pool } from 'pg';
import { createOportunidadesMcpServer } from './modules/oportunidades/oportunidades.mcp.ts';

const url = process.env.READONLY_DATABASE_URL;
if (!url) {
  console.error('Variável de ambiente READONLY_DATABASE_URL não definida (veja backend/.env.example)');
  process.exit(1);
}

const pool = new Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 5_000 });
pool.on('error', (error) => console.error('Erro inesperado no pool só de leitura:', error));

const server = await createOportunidadesMcpServer(pool);
const transport = new StdioServerTransport();
transport.onclose = () => void pool.end();
await server.connect(transport);
console.error('Servidor MCP do sia rodando (stdio).');
