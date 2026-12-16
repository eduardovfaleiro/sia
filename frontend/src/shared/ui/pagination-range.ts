export type PaginationItem = number | "gap";

export function paginationRange(current: number, total: number, siblings = 1): PaginationItem[] {
  const pages = new Set<number>([1, total]);
  for (let page = current - siblings; page <= current + siblings; page++) {
    if (page >= 1 && page <= total) pages.add(page);
  }

  const sorted = [...pages].sort((a, b) => a - b);
  return sorted.flatMap((page, index): PaginationItem[] => {
    const previous = sorted[index - 1];
    if (previous === undefined || page - previous === 1) return [page];
    if (page - previous === 2) return [previous + 1, page];
    return ["gap", page];
  });
}
