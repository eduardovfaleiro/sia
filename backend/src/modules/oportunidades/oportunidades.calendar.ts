export type CalendarOpportunity = {
  id: number;
  title: string;
  summary: string | null;
  link: string;
  deadline: string;
  deadlineEvidence: string | null;
};

const CALENDAR_NAME = 'Prazos internacionais UFSC';
const REFRESH_EVERY = 'PT12H';
const MAX_LINE_OCTETS = 75;
const REMINDER_DAYS_BEFORE = 7;

const brasiliaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const brasiliaToday = (now: Date) => brasiliaDay.format(now);

function addDays(day: string, amount: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

const compactDay = (day: string) => day.replaceAll('-', '');

const compactInstant = (instant: Date) => instant.toISOString().replace(/[-:]|\.\d{3}/g, '');

function escapeText(text: string): string {
  return text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');
}

const stripControlCharacters = (uri: string) => uri.replace(/\p{Cc}/gu, '');

function fold(line: string): string {
  const parts = [''];
  let octets = 0;
  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (octets + size > MAX_LINE_OCTETS) {
      parts.push(' ');
      octets = 1;
    }
    parts[parts.length - 1] += character;
    octets += size;
  }
  return parts.join('\r\n');
}

function description({ summary, deadlineEvidence, link }: CalendarOpportunity): string {
  return [
    summary,
    deadlineEvidence && `Trecho sobre o prazo: “${deadlineEvidence}”`,
    `Publicação oficial: ${link}`,
    'Confira na publicação oficial.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

type EventKind = { id: 'semana' | 'prazo'; prefix: string; day: string };

function eventLines(opportunity: CalendarOpportunity, { id, prefix, day }: EventKind, stamp: string): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:oportunidade-${opportunity.id}-${id}@sia`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compactDay(day)}`,
    `DTEND;VALUE=DATE:${compactDay(addDays(day, 1))}`,
    `SUMMARY:${escapeText(`${prefix}: ${opportunity.title}`)}`,
    `DESCRIPTION:${escapeText(description(opportunity))}`,
    `URL:${stripControlCharacters(opportunity.link)}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ];
}

function opportunityLines(opportunity: CalendarOpportunity, today: string, stamp: string): string[] {
  const reminder: EventKind = {
    id: 'semana',
    prefix: 'Falta 1 semana',
    day: addDays(opportunity.deadline, -REMINDER_DAYS_BEFORE),
  };
  const lastDay: EventKind = { id: 'prazo', prefix: 'Último dia', day: opportunity.deadline };

  return [reminder, lastDay].filter((kind) => kind.day >= today).flatMap((kind) => eventLines(opportunity, kind, stamp));
}

export function buildCalendar(opportunities: CalendarOpportunity[], now: Date): string {
  const today = brasiliaToday(now);
  const stamp = compactInstant(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SIA//Prazos internacionais UFSC//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${CALENDAR_NAME}`,
    `REFRESH-INTERVAL;VALUE=DURATION:${REFRESH_EVERY}`,
    `X-PUBLISHED-TTL:${REFRESH_EVERY}`,
    ...opportunities.flatMap((opportunity) => opportunityLines(opportunity, today, stamp)),
    'END:VCALENDAR',
  ];

  return lines.map((line) => `${fold(line)}\r\n`).join('');
}
