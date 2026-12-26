import { CalendarAlert, CalendarPreview, type CalendarMark } from "@/shared/ui";

const MARKS: CalendarMark[] = [
  { day: 8, label: "Mérito", tone: "danger", delayMs: 150 },
  { day: 10, label: "UNESCO", tone: "danger", delayMs: 300 },
  { day: 17, label: "França", tone: "danger", delayMs: 450 },
  { day: 3, label: "UNESCO", tone: "caution", delayMs: 650 },
];

export function CalendarDemo() {
  return (
    <CalendarPreview
      label="Exemplo de calendário de janeiro de 2027 com prazos do SIA: um aviso uma semana antes e outro no último dia."
      title="Janeiro de 2027"
      firstDay={3}
      lastDay={23}
      marks={MARKS}
    >
      <CalendarAlert
        tone="caution"
        title="3 jan · Falta 1 semana"
        detail="Estancia Internacional UNESCO/ICDE"
        delayMs={750}
      />
      <CalendarAlert
        tone="danger"
        title="10 jan · Último dia"
        detail="Estancia Internacional UNESCO/ICDE"
        delayMs={950}
      />
    </CalendarPreview>
  );
}
