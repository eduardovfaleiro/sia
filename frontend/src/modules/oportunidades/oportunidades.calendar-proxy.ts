import { requestApi } from "./oportunidades.api";
import { parseOportunidadeId } from "./oportunidades.route-id";
import { loadSafely } from "./oportunidades.safe-load";

const FORWARDED_STATUSES = [200, 400, 404];
const FORWARDED_HEADERS = ["content-type", "cache-control"];

function plainText(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}

async function forward(path: string): Promise<Response> {
  const result = await loadSafely(async () => {
    const res = await requestApi(path);
    return { status: res.status, headers: res.headers, body: await res.text() };
  });
  if (!result.ok || !FORWARDED_STATUSES.includes(result.data.status)) {
    return plainText("Não foi possível carregar a agenda agora. Tente de novo mais tarde.", 502);
  }

  const { status, body } = result.data;
  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = result.data.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(body, { status, headers });
}

export function forwardDeadlinesCalendar(search: string): Promise<Response> {
  return forward(`/oportunidades/agenda.ics${search}`);
}

export async function forwardOportunidadeCalendar(rawId: string): Promise<Response> {
  const id = parseOportunidadeId(rawId);
  return id === null ? plainText("Oportunidade não encontrada", 404) : forward(`/oportunidades/${id}/agenda.ics`);
}
