export type CalendarEvent = { title: string; day: string; details: string };
export type EmailDraft = { to: string; subject: string; body: string };
export type SubscriptionFilters = { kind?: string; country?: string; scholarship?: boolean; ufscSelection?: boolean };

const DAY_MS = 86_400_000;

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
  return { address, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}
