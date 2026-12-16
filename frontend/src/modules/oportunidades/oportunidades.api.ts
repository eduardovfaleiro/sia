import { API_URL } from "@/shared/config";
import type { OportunidadesPage } from "./oportunidades.types";

export const PAGE_SIZE = 20;

const REQUEST_TIMEOUT_MS = 10_000;

export async function fetchOportunidadesPage(page: number): Promise<OportunidadesPage> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  const res = await fetch(`${API_URL}/oportunidades?${query}`, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Falha ao buscar oportunidades (HTTP ${res.status})`);
  }

  return res.json();
}
