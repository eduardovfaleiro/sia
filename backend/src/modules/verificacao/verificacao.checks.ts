import { retry } from '../../shared/retry.ts';

export type Targets = { apiUrl: string; siteUrl: string };

type Kinds = Record<string, number>;
type Listed = { id: number; title: string; deadline: string | null };
type Check = { name: string; run: (targets: Targets, now: Date) => Promise<string[]> };

const TIMEOUT_MS = 20_000;
const MAX_UNPROCESSED = 10;
const MAX_DAYS_AHEAD = 500;
const DAY_MS = 86_400_000;
const LISTED_KINDS = ['intercambio', 'cursos_descontos', 'eventos_premios', 'auxilios'];
const GONE_STATUSES = [404, 410];

class ServerError extends Error {}

function request(url: string, init: RequestInit = {}): Promise<Response> {
  return retry(
    async () => {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.status >= 500) throw new ServerError(`HTTP ${res.status}`);
      return res;
    },
    { attempts: 3, baseDelayMs: 2_000, maxDelayMs: 10_000, shouldRetry: () => true },
  );
}

async function read(url: string, init?: RequestInit): Promise<string> {
  const res = await request(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function readJson<Body>(url: string, init?: RequestInit): Promise<Body> {
  return JSON.parse(await read(url, init)) as Body;
}

async function readKinds({ apiUrl }: Targets, status: string): Promise<Kinds> {
  const { kinds } = await readJson<{ kinds: Kinds }>(`${apiUrl}/oportunidades/filtros?situacao=${status}`);
  return kinds;
}

async function checkSite({ siteUrl }: Targets): Promise<string[]> {
  const page = await read(`${siteUrl}/`);
  return page.includes('Não foi possível') ? ['a página inicial abre com mensagem de erro'] : [];
}

async function checkCalendar({ siteUrl }: Targets): Promise<string[]> {
  const calendar = await read(`${siteUrl}/agenda.ics`);
  return calendar.startsWith('BEGIN:VCALENDAR') ? [] : ['a resposta não é um calendário'];
}

async function checkOpenCount(targets: Targets): Promise<string[]> {
  const total = Object.values(await readKinds(targets, 'em_aberto')).reduce((sum, count) => sum + count, 0);
  return total > 0 ? [] : ['nenhuma oportunidade em aberto'];
}

async function checkUnprocessed(targets: Targets): Promise<string[]> {
  const { nao_processadas: total = 0 } = await readKinds(targets, 'todas');
  return total > MAX_UNPROCESSED ? [`${total} publicações sem ficha: a IA não está lendo as novas`] : [];
}

async function checkMcp({ apiUrl }: Targets): Promise<string[]> {
  const answer = await read(`${apiUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  return answer.includes('listar_oportunidades') ? [] : ['a lista de ferramentas veio incompleta'];
}

async function findGoneStatus(url: string): Promise<number | null> {
  try {
    const { status } = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return GONE_STATUSES.includes(status) ? status : null;
  } catch {
    return null;
  }
}

async function checkListed({ apiUrl }: Targets, { id, title, deadline }: Listed, now: Date): Promise<string[]> {
  const problems: string[] = [];
  if (deadline && Date.parse(deadline) - now.getTime() > MAX_DAYS_AHEAD * DAY_MS) {
    problems.push(`${title} (${id}): prazo distante demais, ${deadline}`);
  }

  const { applyUrl } = await readJson<{ applyUrl: string | null }>(`${apiUrl}/oportunidades/${id}`);
  const goneStatus = applyUrl && (await findGoneStatus(applyUrl));
  if (goneStatus) problems.push(`${title} (${id}): o link de inscrição responde ${goneStatus}`);
  return problems;
}

async function checkOpenListings(targets: Targets, now: Date): Promise<string[]> {
  const problems: string[] = [];
  for (const kind of LISTED_KINDS) {
    const { items } = await readJson<{ items: Listed[] }>(
      `${targets.apiUrl}/oportunidades?situacao=em_aberto&tipo=${kind}&pageSize=50`,
    );
    for (const listed of items) problems.push(...(await checkListed(targets, listed, now)));
  }
  return problems;
}

const checks: Check[] = [
  { name: 'API e banco', run: async ({ apiUrl }) => read(`${apiUrl}/health`).then(() => []) },
  { name: 'Site', run: checkSite },
  { name: 'Agenda', run: checkCalendar },
  { name: 'MCP', run: checkMcp },
  { name: 'Lista', run: checkOpenCount },
  { name: 'Fichas', run: checkUnprocessed },
  { name: 'Oportunidades abertas', run: checkOpenListings },
];

export async function findProblems(targets: Targets, now: Date): Promise<string[]> {
  const found = await Promise.all(
    checks.map(async ({ name, run }) => {
      try {
        return (await run(targets, now)).map((problem) => `${name}: ${problem}`);
      } catch (error) {
        return [`${name}: não respondeu como esperado (${error instanceof Error ? error.message : String(error)})`];
      }
    }),
  );
  return found.flat();
}
