import { API_URL } from "@/shared/config";
import type { Oportunidade } from "./oportunidades.types";

export async function fetchOportunidades(): Promise<Oportunidade[]> {
  const res = await fetch(`${API_URL}/oportunidades`);

  if (!res.ok) {
    throw new Error(`Falha ao buscar oportunidades (HTTP ${res.status})`);
  }

  return res.json();
}
