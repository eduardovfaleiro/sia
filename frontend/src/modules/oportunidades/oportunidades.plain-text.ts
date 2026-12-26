import { cacheLife } from "next/cache";
import { factFields } from "./oportunidades.facts";
import { formatDate } from "./oportunidades.format";
import { googleEventUrl } from "./oportunidades.google-event";
import { kindLabels } from "./oportunidades.labels";
import { fetchDetails, fetchOpenDetails, NO_FILTERS } from "./oportunidades.open";
import type { OportunidadeDetail } from "./oportunidades.types";

const RECENT_SELECTIONS = 20;

async function readRecurring(): Promise<OportunidadeDetail[]> {
  const selections = await fetchDetails(
    { ...NO_FILTERS, kind: "intercambio", status: "todas", ufscSelectionOnly: true },
    RECENT_SELECTIONS,
  );
  const olderEditions = new Set(selections.flatMap(({ previousEditions }) => previousEditions.map(({ id }) => id)));
  return selections.filter(
    ({ id, status, usualOpenings }) => status === "encerrada" && usualOpenings.length > 0 && !olderEditions.has(id),
  );
}

function line(label: string, value: string | string[] | null): string | null {
  const text = Array.isArray(value) ? value.join("; ") : value;
  return text ? `- ${label}: ${text}` : null;
}

function describeOpen(oportunidade: OportunidadeDetail, siteUrl: string): string {
  const { id, title, summary, kind, opensAt, deadline, status } = oportunidade;
  return [
    `### ${title}`,
    summary,
    line("Tipo", kindLabels[kind]),
    line("Abre em", opensAt && formatDate(opensAt)),
    line("Prazo", deadline ? formatDate(deadline) : "não informado"),
    ...factFields(oportunidade).map(({ label, value }) => `- ${label}: ${value}`),
    line("O que ganha", oportunidade.benefits),
    line("Quem pode", oportunidade.eligibility),
    line("Cursos aceitos", oportunidade.eligibleCourses),
    line("Como se inscrever", oportunidade.steps),
    line("Contato", oportunidade.contact),
    line("Inscrição", oportunidade.applyUrl),
    line("Publicação oficial", oportunidade.link),
    line("Página no SIA", `${siteUrl}/oportunidades/${id}`),
    line("Salvar o prazo no Google Agenda", deadline && status === "aberta" ? googleEventUrl({ ...oportunidade, deadline }) : null),
  ]
    .filter(Boolean)
    .join("\n");
}

function describeRecurring({ title, summary, usualOpenings, link }: OportunidadeDetail): string {
  return [`### ${title}`, summary, line("Costuma abrir (estimativa)", usualOpenings), line("Última edição", link)]
    .filter(Boolean)
    .join("\n");
}

export async function describeOportunidades(siteUrl: string): Promise<string> {
  "use cache";
  cacheLife("hours");

  const [open, recurring] = await Promise.all([fetchOpenDetails(), readRecurring()]);
  return [
    `## Em aberto (${open.length})`,
    ...open.map((oportunidade) => describeOpen(oportunidade, siteUrl)),
    "## Já encerraram, mas costumam abrir de novo",
    ...recurring.map(describeRecurring),
  ].join("\n\n");
}
