import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import vm from 'node:vm';
import { PUBLIC_CALENDARS } from '../../src/modules/oportunidades/oportunidades.actions.ts';
import { buildCalendar, type CalendarOpportunity } from '../../src/modules/oportunidades/oportunidades.calendar.ts';

type GoogleEvent = {
  id?: string;
  iCalUID: string;
  summary: string;
  description?: string;
  start: { date: string };
  end: { date: string };
};

const NOW = new Date('2026-12-26T15:00:00Z');
const SCRIPT = readFileSync(new URL('../../google-agenda/sincronizar.js', import.meta.url), 'utf8');

const spain: CalendarOpportunity = {
  id: 1,
  title: 'Espanha; negócios, turismo e uma edição com um título bem comprido para dobrar a linha',
  summary: 'Curso de verão\ncom bolsa',
  link: 'https://sinter.ufsc.br/espanha/?lang=pt',
  deadline: '2027-01-20',
  deadlineEvidence: 'até 20/01',
};
const france: CalendarOpportunity = { ...spain, id: 2, title: 'França', deadline: '2027-02-10' };

function setUp({ feed = buildCalendar([spain], NOW), failingQuery = null as string | null } = {}) {
  const calendars = new Map<string, GoogleEvent[]>();
  const triggers: string[] = ['antigo'];
  const state = { feed, failingQuery, writes: 0, status: 200 };
  const eventsOf = (id: string) => calendars.get(id) ?? calendars.set(id, []).get(id)!;

  const context = vm.createContext({
    console: { log() {} },
    Utilities: { formatDate: () => '2026-12-26' },
    UrlFetchApp: {
      fetch: (url: string) => {
        const fails = state.failingQuery !== null && url.endsWith(state.failingQuery);
        return {
          getResponseCode: () => (fails ? 502 : state.status),
          getContentText: () => (fails ? 'Tente mais tarde' : state.feed),
        };
      },
    },
    Calendar: {
      Events: {
        list: (id: string, { pageToken }: { pageToken?: string }) => {
          const start = Number(pageToken ?? 0);
          const next = start + 1;
          return {
            items: eventsOf(id).slice(start, next),
            nextPageToken: next < eventsOf(id).length ? String(next) : undefined,
          };
        },
        import: (event: GoogleEvent, id: string) => {
          state.writes++;
          eventsOf(id).push({ ...event, id: `id-${event.iCalUID}` });
        },
        patch: (changes: Partial<GoogleEvent>, id: string, eventId: string) => {
          state.writes++;
          Object.assign(eventsOf(id).find((event) => event.id === eventId)!, changes);
        },
        remove: (id: string, eventId: string) => {
          state.writes++;
          calendars.set(id, eventsOf(id).filter((event) => event.id !== eventId));
        },
      },
    },
    ScriptApp: {
      getProjectTriggers: () => [...triggers],
      deleteTrigger: (trigger: string) => triggers.splice(triggers.indexOf(trigger), 1),
      newTrigger: (name: string) => ({
        timeBased: () => ({ everyHours: () => ({ create: () => triggers.push(name) }) }),
      }),
    },
  });
  vm.runInContext(SCRIPT, context);

  const run = (name: string) => vm.runInContext(`${name}()`, context);
  const agendas = JSON.parse(vm.runInContext('JSON.stringify(AGENDAS)', context)) as { id: string; filtro: string }[];
  return { state, triggers, run, agendas, ids: agendas.map(({ id }) => id), eventsOf };
}

const summaries = (events: GoogleEvent[]) => events.map(({ start, summary }) => `${start.date} ${summary}`);

describe('sincronização com o Google Agenda', () => {
  test('preenche as quatro agendas com o conteúdo do feed', () => {
    const { run, ids, eventsOf } = setUp();
    run('sincronizar');

    assert.equal(new Set(ids).size, 4);
    for (const id of ids) {
      assert.deepEqual(summaries(eventsOf(id)), [
        `2027-01-13 Falta 1 semana: ${spain.title}`,
        `2027-01-20 Último dia: ${spain.title}`,
      ]);
    }
    const [event] = eventsOf(ids[0]!);
    assert.equal(event!.end.date, '2027-01-14');
    assert.match(event!.description!, /^Curso de verão\ncom bolsa\n\n/);
    assert.ok(event!.description!.includes(spain.link));
  });

  test('sem novidade, não grava nada', () => {
    const { run, state } = setUp();
    run('sincronizar');
    const before = state.writes;
    run('sincronizar');
    assert.equal(state.writes, before);
  });

  test('prazo novo entra, prazo corrigido muda e o que saiu é apagado', () => {
    const { run, state, ids, eventsOf } = setUp({ feed: buildCalendar([spain, france], NOW) });
    run('sincronizar');
    state.feed = buildCalendar([{ ...spain, deadline: '2027-01-25' }, { ...france, id: 3, title: 'Itália' }], NOW);
    run('sincronizar');

    assert.deepEqual(summaries(eventsOf(ids[0]!)).sort(), [
      `2027-01-18 Falta 1 semana: ${spain.title}`,
      `2027-01-25 Último dia: ${spain.title}`,
      '2027-02-03 Falta 1 semana: Itália',
      '2027-02-10 Último dia: Itália',
    ]);
  });

  test('apaga evento que não veio do SIA, mas preserva os passados', () => {
    const { run, ids, eventsOf } = setUp();
    const stray = (id: string, date: string): GoogleEvent => ({
      id,
      iCalUID: `${id}@google.com`,
      summary: id,
      start: { date },
      end: { date },
    });
    eventsOf(ids[0]!).push(stray('intruso', '2026-12-27'), stray('passado', '2026-12-20'));
    run('sincronizar');

    const names = eventsOf(ids[0]!).map(({ summary }) => summary);
    assert.ok(!names.includes('intruso'));
    assert.ok(names.includes('passado'));
  });

  test('falha do site não apaga nada', () => {
    const { run, state, ids, eventsOf } = setUp();
    run('sincronizar');
    state.status = 502;
    assert.throws(() => run('sincronizar'), /502/);
    assert.equal(eventsOf(ids[0]!).length, 2);
  });

  test('feed geral vazio é tratado como falha', () => {
    const { run, state, ids, eventsOf } = setUp();
    run('sincronizar');
    state.feed = buildCalendar([], NOW);
    assert.throws(() => run('sincronizar'), /nenhum prazo/);
    assert.equal(eventsOf(ids[0]!).length, 2);
  });

  test('uma agenda com falha não impede as outras', () => {
    const { run, ids, eventsOf } = setUp({ failingQuery: 'bolsa=sim' });
    assert.throws(() => run('sincronizar'), /com bolsa/);
    assert.deepEqual(
      ids.map((id) => eventsOf(id).length).sort(),
      [0, 2, 2, 2],
    );
  });

  test('o MCP oferece as mesmas agendas que o script preenche', () => {
    const filled = setUp().agendas.map(({ filtro, id }) => [filtro.replace('?', ''), id]);
    assert.deepEqual(Object.fromEntries(filled), PUBLIC_CALENDARS);
  });

  test('instalar deixa um só agendamento, mesmo rodando duas vezes', () => {
    const { run, triggers } = setUp();
    run('instalar');
    run('instalar');
    assert.deepEqual(triggers, ['sincronizar']);
  });
});
