import type { OportunidadeDetail } from "./oportunidades.types";

const DAY_MS = 86_400_000;

type DeadlineEvent = Pick<OportunidadeDetail, "title" | "link"> & { deadline: string };

const compactDate = (time: number) => new Date(time).toISOString().slice(0, 10).replaceAll("-", "");

export function googleEventUrl({ title, link, deadline }: DeadlineEvent): string {
  const start = Date.parse(deadline);
  const url = new URL("https://calendar.google.com/calendar/render");
  url.search = new URLSearchParams({
    action: "TEMPLATE",
    text: `Último dia: ${title}`,
    dates: `${compactDate(start)}/${compactDate(start + DAY_MS)}`,
    details: `Prazo de inscrição. Confira na publicação oficial: ${link}`,
  }).toString();
  return url.href;
}
