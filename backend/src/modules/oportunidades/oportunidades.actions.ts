export type CalendarEvent = { title: string; day: string; details: string };
export type EmailDraft = { to: string; subject: string; body: string };
export type SubscriptionFilters = { kind?: string; country?: string; scholarship?: boolean; ufscSelection?: boolean };

const DAY_MS = 86_400_000;

export const PUBLIC_CALENDARS: Record<string, string> = {
  '': '8aedf0d89e3122affb948167f6e35c34c8c994b7ae67287115a4580a1781030f@group.calendar.google.com',
  'tipo=intercambio': 'c3f6e564bcf9a432cb3b4d7769862a6cedcaebb5da458b8ac0263b3fff0b6312@group.calendar.google.com',
  'bolsa=sim': 'c61c9b77ea0ac0aa140beab878c3fd685a2f7e7688c46565466d456980501d0c@group.calendar.google.com',
  'selecao_ufsc=sim': '4ab6809e7e27f9d5f59798fdd228c5a9f026f6f66013fe2aab1fe8a156abf953@group.calendar.google.com',
};

const compactDay = (time: number) => new Date(time).toISOString().slice(0, 10).replaceAll('-', '');

export function googleEventUrl({ title, day, details }: CalendarEvent): string {
  const start = Date.parse(day);
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${compactDay(start)}/${compactDay(start + DAY_MS)}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

export function gmailUrl({ to, subject, body }: EmailDraft): string {
  return `https://mail.google.com/mail/?${new URLSearchParams({ view: 'cm', fs: '1', to, su: subject, body })}`;
}

export function mailtoUrl({ to, subject, body }: EmailDraft): string {
  const lines = body.replace(/\r?\n/g, '\r\n');
  return `mailto:${encodeURI(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines)}`;
}

function publicCalendarUrl(query: string): string | null {
  const calendarId = PUBLIC_CALENDARS[query];
  if (!calendarId) return null;
  return `https://calendar.google.com/calendar/u/0?cid=${btoa(calendarId).replaceAll('=', '')}`;
}

export function calendarSubscription(
  apiOrigin: string,
  { kind, country, scholarship, ufscSelection }: SubscriptionFilters,
) {
  const query = new URLSearchParams({
    ...(kind && { tipo: kind }),
    ...(country && { pais: country }),
    ...(scholarship && { bolsa: 'sim' }),
    ...(ufscSelection && { selecao_ufsc: 'sim' }),
  });
  const address = `${apiOrigin}/oportunidades/agenda.ics${query.size > 0 ? `?${query}` : ''}`;
  const webcal = address.replace(/^https?:/, 'webcal:');
  const publicCalendar = publicCalendarUrl(query.toString());
  return {
    address,
    webcal,
    google: publicCalendar ?? `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
    worksOnPhone: publicCalendar !== null,
    everything: publicCalendarUrl(''),
  };
}
