const PAGE_PLACEHOLDER = "TESTE";

const FEEDBACK_FORM_URL: string | null =
  "https://docs.google.com/forms/d/e/1FAIpQLSfja72cr3U_Kbi3Kueogsa7Gob9VlcJ-s1RO57BwWGha0X8yg/viewform?usp=pp_url&entry.852733352=TESTE";

export function feedbackHref(page: string, formUrl: string | null = FEEDBACK_FORM_URL): string | null {
  return formUrl && formUrl.replace(PAGE_PLACEHOLDER, encodeURIComponent(page));
}
