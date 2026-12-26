import type { ChatStep } from "./conectar-ia.demos";

const FIRST_STEP_MS = 500;
const TYPING_MS = 32;
const BEFORE_SEND_MS = 350;
const TOOL_MS = 1_500;
const THINKING_MS = 700;
const ACTION_MS = 900;
const LINE_MS = 550;
const BETWEEN_STEPS_MS = 500;
const BEFORE_NEXT_QUESTION_MS = 2_000;

type Timed<Kind extends ChatStep["kind"]> = Extract<ChatStep, { kind: Kind }> & { startsAt: number; endsAt: number };

export type TimedStep = Timed<"question"> | Timed<"tool"> | Timed<"answer"> | Timed<"action">;

function stepDuration(step: ChatStep): number {
  if (step.kind === "question") return step.text.length * TYPING_MS + BEFORE_SEND_MS;
  if (step.kind === "tool") return TOOL_MS;
  if (step.kind === "action") return ACTION_MS;
  return THINKING_MS + step.lines.length * LINE_MS;
}

export function scheduleSteps(steps: ChatStep[]): TimedStep[] {
  let time = FIRST_STEP_MS;
  return steps.map((step, index) => {
    if (index > 0) time += step.kind === "question" ? BEFORE_NEXT_QUESTION_MS : BETWEEN_STEPS_MS;
    const startsAt = time;
    time += stepDuration(step);
    return { ...step, startsAt, endsAt: time };
  });
}

export function typedDraft(steps: TimedStep[], elapsed: number): string {
  const typing = steps.find((step) => step.kind === "question" && elapsed >= step.startsAt && elapsed < step.endsAt);
  if (typing?.kind !== "question") return "";
  return Array.from(typing.text)
    .slice(0, Math.floor((elapsed - typing.startsAt) / TYPING_MS))
    .join("");
}

export function visibleLineCount({ startsAt }: TimedStep, elapsed: number): number {
  return Math.max(0, Math.floor((elapsed - startsAt - THINKING_MS) / LINE_MS) + 1);
}
