const regionNames = new Intl.DisplayNames(["pt-BR"], { type: "region" });

export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;

  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

const conjunction = new Intl.ListFormat("pt-BR", { type: "conjunction" });

export function formatList(items: string[]): string {
  return conjunction.format(items);
}

export function countryName(code: string): string {
  try {
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function formatCountries(codes: string[]): string {
  return codes.map(countryName).join(", ");
}

export function safeHttpUrl(url: string | null): string | null {
  if (!url) return null;

  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}
