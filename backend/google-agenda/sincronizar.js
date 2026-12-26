const SITE = 'https://sia-ufsc.vercel.app';
const FUSO = 'America/Sao_Paulo';
const AGENDAS = [
  {
    nome: 'tudo',
    filtro: '',
    id: '8aedf0d89e3122affb948167f6e35c34c8c994b7ae67287115a4580a1781030f@group.calendar.google.com',
  },
  {
    nome: 'intercâmbio',
    filtro: '?tipo=intercambio',
    id: 'c3f6e564bcf9a432cb3b4d7769862a6cedcaebb5da458b8ac0263b3fff0b6312@group.calendar.google.com',
  },
  {
    nome: 'com bolsa',
    filtro: '?bolsa=sim',
    id: 'c61c9b77ea0ac0aa140beab878c3fd685a2f7e7688c46565466d456980501d0c@group.calendar.google.com',
  },
  {
    nome: 'seleção da UFSC',
    filtro: '?selecao_ufsc=sim',
    id: '4ab6809e7e27f9d5f59798fdd228c5a9f026f6f66013fe2aab1fe8a156abf953@group.calendar.google.com',
  },
];

function instalar() {
  ScriptApp.getProjectTriggers().forEach((trigger) => ScriptApp.deleteTrigger(trigger));
  ScriptApp.newTrigger('sincronizar').timeBased().everyHours(1).create();
  sincronizar();
}

function sincronizar() {
  const failures = [];
  for (const agenda of AGENDAS) {
    try {
      syncCalendar(agenda);
    } catch (error) {
      failures.push(`${agenda.nome}: ${error.message}`);
    }
  }
  if (failures.length > 0) throw new Error(`Agendas não sincronizadas: ${failures.join(' | ')}`);
}

function syncCalendar({ nome, filtro, id }) {
  const wanted = parseCalendar(fetchCalendar(filtro));
  if (filtro === '' && wanted.length === 0) throw new Error('o site não trouxe nenhum prazo');

  const existing = new Map(listUpcoming(id).map((event) => [event.iCalUID, event]));
  const counts = { criados: 0, alterados: 0, apagados: 0 };

  for (const event of wanted) {
    const current = existing.get(event.iCalUID);
    existing.delete(event.iCalUID);
    if (!current) {
      Calendar.Events.import(event, id);
      counts.criados++;
    } else if (hasChanged(current, event)) {
      const { summary, description, start, end } = event;
      Calendar.Events.patch({ summary, description, start, end }, id, current.id);
      counts.alterados++;
    }
  }
  for (const leftover of existing.values()) {
    Calendar.Events.remove(id, leftover.id);
    counts.apagados++;
  }
  console.log(`${nome}: ${JSON.stringify(counts)}`);
}

function fetchCalendar(filtro) {
  const response = UrlFetchApp.fetch(`${SITE}/agenda.ics${filtro}`, { muteHttpExceptions: true });
  const status = response.getResponseCode();
  const body = response.getContentText('UTF-8');
  if (status !== 200) throw new Error(`o site respondeu ${status}`);
  if (!body.startsWith('BEGIN:VCALENDAR') || !body.trimEnd().endsWith('END:VCALENDAR')) {
    throw new Error('a resposta do site não é um calendário completo');
  }
  return body;
}

function listUpcoming(id) {
  const today = Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd');
  const events = [];
  let pageToken;
  do {
    const page = Calendar.Events.list(id, {
      timeMin: `${today}T00:00:00-03:00`,
      singleEvents: true,
      maxResults: 250,
      pageToken,
    });
    events.push(...(page.items || []));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return events.filter(({ start }) => (start.date || start.dateTime).slice(0, 10) >= today);
}

function hasChanged(current, wanted) {
  return (
    current.summary !== wanted.summary ||
    (current.description || '') !== wanted.description ||
    current.start.date !== wanted.start.date ||
    current.end.date !== wanted.end.date
  );
}

function parseCalendar(text) {
  const lines = text.replace(/\r\n /g, '').split('\r\n');
  const events = [];
  let fields = {};
  for (const line of lines) {
    const separator = line.indexOf(':');
    const name = line.slice(0, separator).split(';')[0];
    const value = line.slice(separator + 1);
    if (line === 'BEGIN:VEVENT') fields = {};
    else if (line === 'END:VEVENT') events.push(toEvent(fields));
    else fields[name] = value;
  }
  return events;
}

function toEvent({ UID, SUMMARY, DESCRIPTION, DTSTART, DTEND }) {
  return {
    iCalUID: UID,
    summary: unescapeText(SUMMARY),
    description: unescapeText(DESCRIPTION),
    start: { date: dashedDay(DTSTART) },
    end: { date: dashedDay(DTEND) },
    transparency: 'transparent',
    status: 'confirmed',
  };
}

function unescapeText(text) {
  return text.replace(/\\(.)/g, (_, character) => (character === 'n' ? '\n' : character));
}

function dashedDay(day) {
  return `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
}
