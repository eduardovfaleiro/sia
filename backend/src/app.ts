import express, { type Express, type Request, type Response } from 'express';
import { oportunidadesRouter } from './modules/oportunidades/index.ts';
import { errorHandler, notFoundHandler } from './shared/http/error-handler.ts';

export const app: Express = express();

app.use(express.json());

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.use('/oportunidades', oportunidadesRouter);

app.use(notFoundHandler);
app.use(errorHandler);
