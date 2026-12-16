import { Router, type Request, type Response } from 'express';
import { listOportunidades } from './oportunidades.service.ts';

export const oportunidadesRouter: Router = Router();

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';

function positiveInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 1 && Number.isSafeInteger(parsed) ? parsed : null;
}

oportunidadesRouter.get('/', async (req: Request, res: Response) => {
  const page = positiveInteger(req.query.page, 1);
  const pageSize = positiveInteger(req.query.pageSize, DEFAULT_PAGE_SIZE);

  if (page === null || pageSize === null || pageSize > MAX_PAGE_SIZE) {
    res.status(400).json({
      error: `page deve ser um inteiro a partir de 1 e pageSize um inteiro de 1 a ${MAX_PAGE_SIZE}`,
    });
    return;
  }

  const body = await listOportunidades({ page, pageSize });
  res.set('Cache-Control', CDN_CACHE).json(body);
});
