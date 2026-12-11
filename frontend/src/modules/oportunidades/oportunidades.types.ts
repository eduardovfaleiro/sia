// Cópia do tipo do backend (backend/src/modules/oportunidades/oportunidades.types.ts).
// Mantenha os dois iguais.
export type Oportunidade = {
  id: number;
  titulo: string;
  link: string;
  /** Data de publicação em ISO 8601, UTC (ex.: "2026-11-23T14:27:11Z"). */
  publicadaEm: string;
  /** HTML do post, como vem do WordPress. */
  conteudoHtml: string;
};
