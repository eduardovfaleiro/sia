import { safeHttpUrl } from "./oportunidades.format";
import type { OportunidadeDetail, OportunidadeSource } from "./oportunidades.types";

const UNKNOWN_SOURCE_NAME = "Publicação oficial";
const NOTICE_NAME = "Edital em PDF";
const NOT_A_NOTICE = /formul[aá]rio|anexo|modelo/i;

const opportunitiesSite = {
  name: "Site de Oportunidades da UFSC",
  address: "oportunidadesinternacionais.ufsc.br",
  url: "https://oportunidadesinternacionais.ufsc.br/",
};
const sinterSite = { name: "Site da SINTER", address: "sinter.ufsc.br", url: "https://sinter.ufsc.br/" };
const sinterInstagram = {
  name: "Instagram da SINTER",
  address: "@sinterufsc",
  url: "https://www.instagram.com/sinterufsc/",
};

export type ReadSource = { name: string; address: string | null; url: string | null };

export const readSources: ReadSource[] = [
  opportunitiesSite,
  sinterSite,
  { name: "Editais em PDF", address: null, url: null },
  sinterInstagram,
];

const namesByHost = new Map([
  ["oportunidadesinternacionais.ufsc.br", opportunitiesSite.name],
  ["sinter.ufsc.br", sinterSite.name],
  ["sinter.paginas.ufsc.br", sinterSite.name],
  ["instagram.com", sinterInstagram.name],
]);

export function sourceName(url: string | null): string {
  const href = safeHttpUrl(url);
  if (!href) return UNKNOWN_SOURCE_NAME;

  const host = new URL(href).hostname.replace(/^www\./, "");
  return namesByHost.get(host) ?? UNKNOWN_SOURCE_NAME;
}

export function isInstagramPost(url: string): boolean {
  return sourceName(url) === sinterInstagram.name;
}

function originName({ kind, title, url }: OportunidadeSource): string | null {
  if (kind === "edital") return NOT_A_NOTICE.test(title) ? null : NOTICE_NAME;
  return kind === "retificacao" ? `${sourceName(url)} (retificação)` : sourceName(url);
}

export type OriginLink = { href: string; name: string };

export function originLinks({ link, sources }: Pick<OportunidadeDetail, "link" | "sources">): OriginLink[] {
  const publication: OportunidadeSource = { kind: "publicacao", title: "", url: link, textAvailable: true };
  const ordered = [
    publication,
    ...sources.filter((source) => source.kind !== "edital"),
    ...sources.filter((source) => source.kind === "edital"),
  ];

  const namesByHref = new Map<string, string>();
  for (const source of ordered) {
    const href = safeHttpUrl(source.url);
    const name = originName(source);
    if (href && name && !namesByHref.has(href)) namesByHref.set(href, name);
  }

  const timesUsed = new Map<string, number>();
  return [...namesByHref].map(([href, name]) => {
    const times = (timesUsed.get(name) ?? 0) + 1;
    timesUsed.set(name, times);
    return { href, name: times > 1 ? `${name} ${times}` : name };
  });
}
