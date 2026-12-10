import { Router, type Request, type Response } from 'express';
import { listarOportunidades } from './oportunidades.service.ts';

export const oportunidadesRouter: Router = Router();

// No Express 5, erros lançados em handlers async vão direto para o errorHandler.
oportunidadesRouter.get('/', async (_req: Request, res: Response) => {
  const oportunidades = await listarOportunidades();
  res.json(oportunidades);
});
