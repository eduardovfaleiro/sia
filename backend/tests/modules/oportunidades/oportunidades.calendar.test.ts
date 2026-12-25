import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildCalendar, type CalendarOpportunity } from '../../../src/modules/oportunidades/oportunidades.calendar.ts';

const NOW = new Date('2026-03-10T15:30:45.123Z');

function makeOpportunity(overrides: Partial<CalendarOpportunity> = {}): CalendarOpportunity {
  return {
    id: 10001,
    title: 'Edital Portugal',
    summary: 'Intercâmbio em Lisboa',
    link: 'https://sinter.ufsc.br/edital',
    deadline: '2026-03-31',
    deadlineEvidence: 'até 31/03 às 17h',
    ...overrides,
  };
}

const build = (overrides: Partial<CalendarOpportunity> = {}, now = NOW) =>
  buildCalendar([makeOpportunity(overrides)], now);

const lines = (calendar: string) => calendar.replaceAll('\r\n ', '').split('\r\n').filter(Boolean);

const values = (calendar: string, property: string) =>
  lines(calendar)
    .filter((line) => line.startsWith(`${property}:`))
    .map((line) => line.slice(property.length + 1));

describe('buildCalendar', () => {
  test('sem oportunidades é um calendário válido e vazio', () => {
    assert.deepEqual(lines(buildCalendar([], NOW)), [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SIA//Prazos internacionais UFSC//PT-BR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Prazos internacionais UFSC',
      'REFRESH-INTERVAL;VALUE=DURATION:PT12H',
      'X-PUBLISHED-TTL:PT12H',
      'END:VCALENDAR',
    ]);
  });

  test('termina toda linha em CRLF', () => {
    const calendar = build();

    assert.ok(calendar.endsWith('END:VCALENDAR\r\n'));
    assert.doesNotMatch(calendar.replaceAll('\r\n', ''), /[\r\n]/);
  });

  test('cria o aviso de uma semana antes e o do último dia, de dia inteiro', () => {
    const calendar = build();

    assert.deepEqual(values(calendar, 'SUMMARY'), ['Falta 1 semana: Edital Portugal', 'Último dia: Edital Portugal']);
    assert.deepEqual(values(calendar, 'DTSTART;VALUE=DATE'), ['20260324', '20260331']);
    assert.deepEqual(values(calendar, 'DTEND;VALUE=DATE'), ['20260325', '20260401']);
    assert.deepEqual(values(calendar, 'DTSTAMP'), ['20260310T153045Z', '20260310T153045Z']);
    assert.deepEqual(values(calendar, 'URL'), [
      'https://sinter.ufsc.br/edital',
      'https://sinter.ufsc.br/edital',
    ]);
    assert.doesNotMatch(calendar, /VALARM/);
  });

  test('o UID depende só da oportunidade e do tipo de evento', () => {
    const before = values(build(), 'UID');
    const after = values(build({ title: 'Outro', deadline: '2026-05-01' }, new Date('2026-04-01T12:00:00Z')), 'UID');

    assert.deepEqual(before, ['oportunidade-10001-semana@sia', 'oportunidade-10001-prazo@sia']);
    assert.deepEqual(after, before);
  });

  test('omite o aviso de uma semana quando a data já passou, mas não quando é hoje', () => {
    assert.deepEqual(values(build({ deadline: '2026-03-16' }), 'SUMMARY'), ['Último dia: Edital Portugal']);
    assert.equal(values(build({ deadline: '2026-03-17' }), 'SUMMARY').length, 2);
  });

  test('o dia de hoje é o de Brasília, e não o de UTC', () => {
    const lateEvening = new Date('2026-03-11T01:00:00Z');

    assert.equal(values(build({ deadline: '2026-03-17' }, lateEvening), 'SUMMARY').length, 2);
  });

  test('descreve com resumo, trecho do prazo, link e o pedido para conferir', () => {
    assert.equal(
      values(build(), 'DESCRIPTION')[0],
      'Intercâmbio em Lisboa\\n\\nTrecho sobre o prazo: “até 31/03 às 17h”\\n\\n' +
        'Publicação oficial: https://sinter.ufsc.br/edital\\n\\nConfira na publicação oficial.',
    );
  });

  test('sem resumo e sem trecho, a descrição fica só com o link e o pedido', () => {
    assert.equal(
      values(build({ summary: null, deadlineEvidence: null }), 'DESCRIPTION')[0],
      'Publicação oficial: https://sinter.ufsc.br/edital\\n\\nConfira na publicação oficial.',
    );
  });

  test('escapa barra invertida, ponto e vírgula, vírgula e quebra de linha', () => {
    const calendar = build({ title: 'A\\B; C, D\r\nE\nF' });

    assert.equal(values(calendar, 'SUMMARY')[1], 'Último dia: A\\\\B\\; C\\, D\\nE\\nF');
  });

  test('um link com quebra de linha não cria propriedades novas', () => {
    const calendar = build({ link: 'https://exemplo.org/a\r\nATTENDEE:x' });

    assert.equal(values(calendar, 'ATTENDEE').length, 0);
    assert.equal(values(calendar, 'URL')[0], 'https://exemplo.org/aATTENDEE:x');
  });

  test('dobra em 75 octetos sem cortar caracteres', () => {
    const title = `${'ção 🌍 '.repeat(40)}fim`;
    const calendar = build({ title });

    for (const line of calendar.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
    assert.doesNotMatch(calendar, /\uFFFD/);
    assert.equal(Buffer.from(calendar, 'utf8').toString('utf8'), calendar);
    assert.equal(values(calendar, 'SUMMARY')[1], `Último dia: ${title}`);
  });

  test('uma linha com exatamente 75 octetos não é dobrada, e com 76 é', () => {
    const prefix = 'SUMMARY:Último dia: ';
    const fill = 75 - Buffer.byteLength(prefix);

    assert.ok(build({ title: 'a'.repeat(fill) }).includes(`\r\n${prefix}${'a'.repeat(fill)}\r\nDESCRIPTION`));
    assert.ok(build({ title: 'a'.repeat(fill + 1) }).includes(`\r\n${prefix}${'a'.repeat(fill)}\r\n a\r\n`));
  });
});
