const PUBLIC_GOOGLE_CALENDAR_ID =
  "8aedf0d89e3122affb948167f6e35c34c8c994b7ae67287115a4580a1781030f@group.calendar.google.com";

type AlertChoice = { id: string; label: string; query: string };

export const ALERT_CHOICES: readonly [AlertChoice, ...AlertChoice[]] = [
  { id: "tudo", label: "Tudo", query: "" },
  { id: "intercambio", label: "Só intercâmbio", query: "tipo=intercambio" },
  { id: "bolsa", label: "Só com bolsa", query: "bolsa=sim" },
  { id: "selecao_ufsc", label: "Só seleção da UFSC", query: "selecao_ufsc=sim" },
];

export function parseAlertChoice(raw: string | string[] | undefined): AlertChoice {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return ALERT_CHOICES.find((choice) => choice.id === value) ?? ALERT_CHOICES[0];
}

export function alertChoiceHref({ id }: AlertChoice): string {
  return id === ALERT_CHOICES[0].id ? "/conectar-agenda" : `/conectar-agenda?receber=${id}`;
}

function googleCalendarLink(query: string, webcal: string) {
  return query
    ? { google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`, googleNeedsComputer: true }
    : {
        google: `https://calendar.google.com/calendar/u/0?cid=${btoa(PUBLIC_GOOGLE_CALENDAR_ID).replaceAll("=", "")}`,
        googleNeedsComputer: false,
      };
}

export function subscriptionLinks(protocol: string, host: string, { query }: AlertChoice) {
  const path = query ? `/agenda.ics?${query}` : "/agenda.ics";
  const webcal = `webcal://${host}${path}`;
  return {
    address: `${protocol}://${host}${path}`,
    webcal,
    ...googleCalendarLink(query, webcal),
  };
}
