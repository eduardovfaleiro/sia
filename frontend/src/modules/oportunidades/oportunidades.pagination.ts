export const PAGE_PARAM = "pagina";

export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || !/^\d+$/.test(raw)) return 1;

  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

export function hrefForPage(page: number): string {
  return page <= 1 ? "/" : `/?${PAGE_PARAM}=${page}`;
}
