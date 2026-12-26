import { countryName } from "./oportunidades.format";
import { kindLabels } from "./oportunidades.labels";
import type { OportunidadeDetail } from "./oportunidades.types";

const COUNTRY_PREFIX = /^\s*\[[^\]]+\]\s*/;
const ANNOUNCEMENT_TAIL =
  /\s*(?:[–-]\s*inscriç(?:ão|ões)\b|,\s*com inscriç(?:ão|ões)\b|\b(?:abre|recebe|está com|será realizad[oa])\s).*$/i;
const MIN_TITLE_LENGTH = 12;

export function posterTitle(title: string): string {
  const withoutCountry = title.replace(COUNTRY_PREFIX, "").trim();
  const short = withoutCountry.replace(ANNOUNCEMENT_TAIL, "").trim();
  return short.length >= MIN_TITLE_LENGTH ? short : withoutCountry;
}

const dayAndMonth = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });

export function posterTag({ deadline, kind }: Pick<OportunidadeDetail, "deadline" | "kind">): string {
  const text = deadline ? `Até ${dayAndMonth.format(new Date(`${deadline}T00:00:00Z`))}` : kindLabels[kind];
  return text.toUpperCase();
}

export function posterLabels({ countries, scholarship, online }: OportunidadeDetail): string[] {
  const abroad = countries.filter((code) => code !== "BR");
  return [
    ...(scholarship === "sim" ? ["Com bolsa"] : []),
    ...(abroad.length > 2 ? [`${abroad.length} países`] : abroad.map(countryName)),
    ...(online ? ["Online"] : []),
  ];
}

export function posterSummary({ summary }: Pick<OportunidadeDetail, "summary">): string {
  return (summary ?? "Veja os detalhes na página da oportunidade.").replaceAll("R$ ", "R$\u00a0");
}

export function storyHeadline(daysLeft: number): string {
  if (daysLeft === 0) return "Fecha hoje!";
  if (daysLeft === 1) return "Fecha amanhã!";
  return `Faltam ${daysLeft} dias!`;
}

export function shorten(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 1)).replace(/[\s.,;:–-]+$/, "")}…`;
}
