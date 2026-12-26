import { formatDate } from "./oportunidades.format";
import type { Oportunidade } from "./oportunidades.types";

const DAY_MS = 86_400_000;
const URGENT_DAYS = 7;

const brasiliaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

export type Countdown = { text: string; urgent: boolean; muted: boolean };

export function daysUntil(deadline: string, now: Date): number {
  return Math.round((Date.parse(deadline) - Date.parse(brasiliaDay.format(now))) / DAY_MS);
}

export function countdown({ status, deadline }: Pick<Oportunidade, "status" | "deadline">, now: Date): Countdown {
  if (!deadline) return { text: "Sem prazo", urgent: false, muted: true };
  if (status === "encerrada") return { text: `Encerrou ${formatDate(deadline)}`, urgent: false, muted: true };

  const days = daysUntil(deadline, now);
  const urgent = days <= URGENT_DAYS;
  if (days <= 0) return { text: "Último dia", urgent, muted: false };
  return { text: days === 1 ? "Falta 1 dia" : `Faltam ${days} dias`, urgent, muted: false };
}
