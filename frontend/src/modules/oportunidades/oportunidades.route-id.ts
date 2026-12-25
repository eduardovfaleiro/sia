export function parseOportunidadeId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;

  const id = Number(raw);
  return Number.isSafeInteger(id) && id >= 1 ? id : null;
}
