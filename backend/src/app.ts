import express, { type Express, type Request, type Response } from 'express';
import { oportunidadesRouter } from './modules/oportunidades/index.ts';
import { createRemoteMcpFromEnv } from './remote-mcp.ts';
import { checkConnection } from './shared/db.ts';
import { errorHandler, notFoundHandler } from './shared/http/error-handler.ts';

const remoteMcp = createRemoteMcpFromEnv();

export const app: Express = express();
app.disable('x-powered-by');

app.use(remoteMcp.app);
app.use(express.json());

app.get('/health', async (_req: Request, res: Response) => {
  try {
    await checkConnection();
    res.json({ status: 'ok', database: 'ok' });
  } catch (err) {
    console.error('Health check: banco indisponível', err);
    res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.use('/oportunidades', oportunidadesRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export const closeRemoteMcp = remoteMcp.close;

export default app;
