type AlertChoice = { id: string; label: string; query: string; googleCalendarId: string };

export const ALERT_CHOICES: readonly [AlertChoice, ...AlertChoice[]] = [
  {
    id: "tudo",
    label: "Tudo",
    query: "",
    googleCalendarId: "8aedf0d89e3122affb948167f6e35c34c8c994b7ae67287115a4580a1781030f",
  },
  {
    id: "intercambio",
    label: "Só intercâmbio",
    query: "tipo=intercambio",
    googleCalendarId: "c3f6e564bcf9a432cb3b4d7769862a6cedcaebb5da458b8ac0263b3fff0b6312",
  },
  {
    id: "bolsa",
    label: "Só com bolsa",
    query: "bolsa=sim",
    googleCalendarId: "c61c9b77ea0ac0aa140beab878c3fd685a2f7e7688c46565466d456980501d0c",
  },
  {
    id: "selecao_ufsc",
    label: "Só seleção da UFSC",
    query: "selecao_ufsc=sim",
    googleCalendarId: "4ab6809e7e27f9d5f59798fdd228c5a9f026f6f66013fe2aab1fe8a156abf953",
  },
];

export function parseAlertChoice(raw: string | string[] | undefined): AlertChoice {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return ALERT_CHOICES.find((choice) => choice.id === value) ?? ALERT_CHOICES[0];
}

export function alertChoiceHref({ id }: AlertChoice): string {
  return id === ALERT_CHOICES[0].id ? "/conectar-agenda" : `/conectar-agenda?receber=${id}`;
}

function googleCalendarLink(calendarId: string) {
  const cid = btoa(`${calendarId}@group.calendar.google.com`).replaceAll("=", "");
  return `https://calendar.google.com/calendar/u/0?cid=${cid}`;
}

export function subscriptionLinks(protocol: string, host: string, { query, googleCalendarId }: AlertChoice) {
  const path = query ? `/agenda.ics?${query}` : "/agenda.ics";
  const webcal = `webcal://${host}${path}`;
  return {
    address: `${protocol}://${host}${path}`,
    webcal,
    google: googleCalendarLink(googleCalendarId),
  };
}
