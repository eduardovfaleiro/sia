import type { OportunidadeDetail } from "./oportunidades.types";

const PAGE_PLACEHOLDER = "TESTE";

const FEEDBACK_FORM_URL: string | null = null;

export function feedbackHref(
  { id, title }: Pick<OportunidadeDetail, "id" | "title">,
  formUrl: string | null = FEEDBACK_FORM_URL,
): string | null {
  return formUrl && formUrl.replace(PAGE_PLACEHOLDER, encodeURIComponent(`${title} (/oportunidades/${id})`));
}
