import type { ReactNode } from "react";
import { cx } from "./cx";
import { Text } from "./text";
import { toneClasses, type Tone } from "./tones";

export type CalendarMark = { day: number; label: string; tone: Tone; delayMs: number };

type CalendarPreviewProps = {
  label: string;
  title: string;
  firstDay: number;
  lastDay: number;
  marks: CalendarMark[];
  children: ReactNode;
};

const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function CalendarPreview({ label, title, firstDay, lastDay, marks, children }: CalendarPreviewProps) {
  const days = Array.from({ length: lastDay - firstDay + 1 }, (_, index) => firstDay + index);

  return (
    <div role="img" aria-label={label} className="overflow-hidden rounded-box bg-surface edge-strong shadow-raised">
      <div className="bg-surface-muted px-4 py-2 edge-b-strong">
        <Text weight="bold">{title}</Text>
      </div>
      <div className="flex flex-col gap-3 p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="text-center text-caption text-ink-muted">
              {weekday}
            </span>
          ))}
          {days.map((day) => (
            <CalendarDay key={day} day={day} mark={marks.find((mark) => mark.day === day)} />
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">{children}</div>
      </div>
    </div>
  );
}

function CalendarDay({ day, mark }: { day: number; mark?: CalendarMark }) {
  return (
    <div className="relative h-10 overflow-hidden rounded-control edge-thin sm:h-14">
      <span className="absolute top-1 left-1 text-caption">{day}</span>
      {mark && (
        <div
          className={cx("calendar-enter absolute inset-0 flex flex-col justify-between p-1", toneClasses[mark.tone])}
          style={{ animationDelay: `${mark.delayMs}ms` }}
        >
          <span className="text-caption font-bold">{day}</span>
          <span className="hidden truncate text-caption font-bold sm:block">{mark.label}</span>
        </div>
      )}
    </div>
  );
}

type CalendarAlertProps = { tone: Tone; title: string; detail: string; delayMs: number };

export function CalendarAlert({ tone, title, detail, delayMs }: CalendarAlertProps) {
  return (
    <div
      className={cx("calendar-enter rounded-control px-3 py-2 edge-thin", toneClasses[tone])}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <Text size="caption" weight="bold">
        {title}
      </Text>
      <Text size="caption">{detail}</Text>
    </div>
  );
}
