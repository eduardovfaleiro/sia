import { Router, type Request, type Response } from 'express';
import { KIND_VALUES, LANGUAGE_VALUES } from './oportunidades.ficha.ts';
import {
  getDeadlinesCalendar,
  getOportunidade,
  getOportunidadeCalendar,
  listFilterOptions,
  listOportunidades,
} from './oportunidades.service.ts';
import type { OportunidadesFilters } from './oportunidades.types.ts';

export const oportunidadesRouter: Router = Router();

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_DATABASE_INTEGER = 2_147_483_647;
const CDN_CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400';
const KIND_FILTERS = [...KIND_VALUES, 'nao_processadas', 'tudo'] as const;
const STATUS_FILTERS = ['em_aberto', 'todas'] as const;
const FILTERS_ERROR =
  `tipo deve ser um de ${KIND_FILTERS.join(', ')}; situacao, em_aberto ou todas; ` +
  `pais, um código de país com duas letras maiúsculas (FR); idioma, um de ${LANGUAGE_VALUES.join(', ')}; ` +
  'bolsa, selecao_ufsc e online, só sim';

function positiveInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= 1 && Number.isSafeInteger(parsed) ? parsed : null;
}

function isOneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return (values as readonly unknown[]).includes(value);
}

function isOptionalYes(value: unknown): boolean {
  return value === undefined || value === 'sim';
}

function parseFilters(query: Request['query']): OportunidadesFilters | null {
  const { tipo = 'intercambio', situacao = 'todas', pais, bolsa, selecao_ufsc, idioma, online } = query;
  if (!isOneOf(KIND_FILTERS, tipo) || !isOneOf(STATUS_FILTERS, situacao)) return null;
  if (pais !== undefined && (typeof pais !== 'string' || !/^[A-Z]{2}$/.test(pais))) return null;
  if (idioma !== undefined && !isOneOf(LANGUAGE_VALUES, idioma)) return null;
  if (![bolsa, selecao_ufsc, online].every(isOptionalYes)) return null;

  return {
    kind: tipo === 'tudo' ? null : tipo,
    status: situacao,
    country: pais ?? null,
    scholarshipOnly: bolsa === 'sim',
    ufscSelectionOnly: selecao_ufsc === 'sim',
    language: idioma ?? null,
    onlineOnly: online === 'sim',
  };
}

function parseId(raw: string): number | null {
  const id = positiveInteger(raw, 0);
  return id !== null && id <= MAX_DATABASE_INTEGER ? id : null;
}

function sendCached(res: Response, body: object) {
  res.set('Cache-Control', CDN_CACHE).json(body);
}

function sendCalendar(res: Response, calendar: string) {
  res.set({ 'Cache-Control': CDN_CACHE, 'Content-Type': 'text/calendar; charset=utf-8' }).send(calendar);
}

function sendNotFound(res: Response) {
  res.status(404).json({ error: 'Oportunidade não encontrada' });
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

  sendCached(res, await listOportunidades({ page, pageSize }, filters));
});

oportunidadesRouter.get('/filtros', async (req: Request, res: Response) => {
  const filters = parseFilters(req.query);
  if (!filters) {
    res.status(400).json({ error: FILTERS_ERROR });
    return;
  }

  sendCached(res, await listFilterOptions(filters));
});

oportunidadesRouter.get('/agenda.ics', async (req: Request, res: Response) => {
  const filters = parseFilters(req.query);
  if (!filters) {
    res.status(400).json({ error: FILTERS_ERROR });
    return;
  }

  const kind = req.query.tipo === undefined ? null : filters.kind;
  sendCalendar(res, await getDeadlinesCalendar({ ...filters, kind }));
});

oportunidadesRouter.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
  const id = parseId(req.params.id);
  const found = id === null ? null : await getOportunidade(id);

  if (!found) {
    sendNotFound(res);
    return;
  }

  sendCached(res, found);
});

oportunidadesRouter.get('/:id/agenda.ics', async (req: Request<{ id: string }>, res: Response) => {
  const id = parseId(req.params.id);
  const calendar = id === null ? null : await getOportunidadeCalendar(id);

  if (calendar === null) {
    sendNotFound(res);
    return;
  }

  sendCalendar(res, calendar);
});
