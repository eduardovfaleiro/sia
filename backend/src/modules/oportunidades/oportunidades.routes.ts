import { Router, type Request, type Response } from 'express';
import { listOportunidades } from './oportunidades.service.ts';

export const oportunidadesRouter: Router = Router();

oportunidadesRouter.get('/', async (_req: Request, res: Response) => {
  const oportunidades = await listOportunidades();
  res.json(oportunidades);
});
