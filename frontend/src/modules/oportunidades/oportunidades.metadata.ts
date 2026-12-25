import type { Metadata } from "next";
import { fetchOportunidade } from "./oportunidades.api";
import { parseOportunidadeId } from "./oportunidades.route-id";
import { loadSafely } from "./oportunidades.safe-load";

export async function oportunidadeMetadata(rawId: string): Promise<Metadata> {
  const id = parseOportunidadeId(rawId);
  if (id === null) return { title: "Oportunidade não encontrada" };

  const result = await loadSafely(() => fetchOportunidade(id));
  if (!result.ok) return { title: "Oportunidade" };
  if (!result.data) return { title: "Oportunidade não encontrada" };

  return { title: result.data.title, description: result.data.summary ?? undefined };
}
