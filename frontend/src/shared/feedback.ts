const PAGE_PLACEHOLDER = "TESTE";

const FEEDBACK_FORM_URL: string | null = "https://tally.so/r/zEeAZR?pagina=TESTE";

export function feedbackHref(page: string, formUrl: string | null = FEEDBACK_FORM_URL): string | null {
  return formUrl && formUrl.replace(PAGE_PLACEHOLDER, encodeURIComponent(page));
}
