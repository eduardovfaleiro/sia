import { buscarOportunidades } from './oportunidades.source.ts';
import type { Oportunidade } from './oportunidades.types.ts';

// TODO: guardar o resultado em cache (em memória, por algumas horas) para não
// chamar a UFSC a cada request.
export async function listarOportunidades(): Promise<Oportunidade[]> {
  return buscarOportunidades();
}
