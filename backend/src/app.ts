import express, { type Express, type Request, type Response } from 'express';
import { oportunidadesRouter } from './modules/oportunidades/index.ts';
import { verificarConexao } from './shared/db.ts';
import { errorHandler, notFoundHandler } from './shared/http/error-handler.ts';

export const app: Express = express();

app.use(express.json());

app.get('/health', async (_req: Request, res: Response) => {
  try {
    await verificarConexao();
    res.json({ status: 'ok', database: 'ok' });
  } catch (err) {
    console.error('Health check: banco indisponível', err);
    res.status(503).json({ status: 'degraded', database: 'indisponível' });
  }
});

app.use('/oportunidades', oportunidadesRouter);

app.use(notFoundHandler);
app.use(errorHandler);
