import { CalendarAlert, CalendarPreview, Stack, Text, type CalendarMark } from "@/shared/ui";

const MARKS: CalendarMark[] = [
  { day: 8, label: "Mérito", tone: "danger", delayMs: 500 },
  { day: 10, label: "UNESCO", tone: "danger", delayMs: 900 },
  { day: 17, label: "França", tone: "danger", delayMs: 1300 },
  { day: 3, label: "UNESCO", tone: "caution", delayMs: 2000 },
];

export function CalendarDemo() {
  return (
    <Stack gap="md">
      <CalendarPreview
        label="Exemplo de calendário de janeiro de 2027 com prazos do SIA: um aviso uma semana antes e outro no último dia."
        title="Janeiro de 2027"
        firstDay={3}
        lastDay={23}
        marks={MARKS}
      >
        <CalendarAlert tone="caution" title="3 jan · Falta 1 semana" detail="Estancia Internacional UNESCO/ICDE" delayMs={2300} />
        <CalendarAlert tone="danger" title="10 jan · Último dia" detail="Estancia Internacional UNESCO/ICDE" delayMs={3100} />
      </CalendarPreview>
      <Text size="caption" tone="muted">
        Exemplo com alguns prazos reais do SIA. Os seus entram sozinhos depois de conectar.
      </Text>
    </Stack>
  );
}
