import { Router, type Request, type Response } from 'express';
import { listFilterOptions, listOportunidades } from './oportunidades.service.ts';
import type { OportunidadeStatusFilter, OportunidadesFilters } from './oportunidades.types.ts';

export const oportunidadesRouter: Router = Router();

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';
const STATUS_FILTERS: readonly OportunidadeStatusFilter[] = ['em_aberto', 'encerradas', 'todas'];
const FILTERS_ERROR =
  'situacao deve ser em_aberto, encerradas ou todas; pais, um código de país com duas letras maiúsculas (FR); bolsa, só sim';

function positiveInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 1 && Number.isSafeInteger(parsed) ? parsed : null;
}

function isStatusFilter(value: string): value is OportunidadeStatusFilter {
  return (STATUS_FILTERS as readonly string[]).includes(value);
}

function parseFilters(query: Request['query']): OportunidadesFilters | null {
  const { situacao = 'todas', pais, bolsa } = query;
  if (typeof situacao !== 'string' || !isStatusFilter(situacao)) return null;
  if (pais !== undefined && (typeof pais !== 'string' || !/^[A-Z]{2}$/.test(pais))) return null;
  if (bolsa !== undefined && bolsa !== 'sim') return null;
  return { status: situacao, country: pais ?? null, scholarshipOnly: bolsa === 'sim' };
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

  const filters = parseFilters(req.query);
  if (!filters) {
    res.status(400).json({ error: FILTERS_ERROR });
    return;
  }

  const body = await listOportunidades({ page, pageSize }, filters);
  res.set('Cache-Control', CDN_CACHE).json(body);
});

oportunidadesRouter.get('/filtros', async (req: Request, res: Response) => {
  const filters = parseFilters(req.query);
  if (!filters) {
    res.status(400).json({ error: FILTERS_ERROR });
    return;
  }

  const body = await listFilterOptions(filters);
  res.set('Cache-Control', CDN_CACHE).json(body);
});
