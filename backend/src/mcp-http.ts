import { createRemoteMcpFromEnv } from './remote-mcp.ts';
import { requiredPort } from './shared/env.ts';

const port = requiredPort('MCP_PORT');
const remoteMcp = createRemoteMcpFromEnv();

const server = remoteMcp.app.listen(port, () => console.log(`Servidor MCP remoto do sia em http://localhost:${port}/mcp`));

function shutdown() {
  server.close(() => void remoteMcp.close());
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
