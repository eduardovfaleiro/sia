// Cópia do tipo do backend (backend/src/modules/oportunidades/oportunidades.types.ts).
// Mantenha os dois iguais.
export type Oportunidade = {
  id: number;
  title: string;
  link: string;
  /** Data de publicação em ISO 8601, UTC (ex.: "2026-11-23T14:27:11.000Z"). */
  publishedAt: string;
  /** HTML do post, como vem do WordPress. */
  contentHtml: string;
};
