// Cópia do tipo do backend (backend/src/modules/oportunidades/oportunidades.types.ts).
// Mantenha os dois iguais.
export type Oportunidade = {
  id: number;
  titulo: string;
  link: string;
  /** Data de publicação em ISO 8601 (ex.: "2026-11-23T11:27:11"). */
  publicadaEm: string;
  /** HTML do post, como vem do WordPress. */
  conteudoHtml: string;
};
