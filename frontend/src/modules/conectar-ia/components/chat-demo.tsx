"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Button,
  ChatActionCard,
  ChatAnswerLine,
  ChatQuestion,
  ChatThinking,
  ChatToolCall,
  ChatWindow,
  Cluster,
  Stack,
  Text,
} from "@/shared/ui";
import { chatDemos } from "../conectar-ia.demos";
import { scheduleSteps, typedDraft, visibleLineCount, type TimedStep } from "../conectar-ia.timeline";

const TICK_MS = 40;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

function ChatStepView({ step, elapsed }: { step: TimedStep; elapsed: number }) {
  if (step.kind === "question") return elapsed >= step.endsAt && <ChatQuestion>{step.text}</ChatQuestion>;
  if (elapsed < step.startsAt) return null;
  if (step.kind === "tool") {
    return <ChatToolCall name={step.name} label={step.label} result={elapsed >= step.endsAt ? step.result : null} />;
  }

  if (step.kind === "action") return <ChatActionCard title={step.title} detail={step.detail} action={step.action} />;

  const count = visibleLineCount(step, elapsed);
  if (count === 0) return <ChatThinking />;
  return (
    <Stack gap="sm">
      {step.lines.slice(0, count).map(({ text, item }) => (
        <ChatAnswerLine key={text} item={item}>
          {text}
        </ChatAnswerLine>
      ))}
    </Stack>
  );
}

export function ChatDemo() {
  const [demo, setDemo] = useState(chatDemos[0]);
  const [playedMs, setPlayedMs] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const reducedMotion = useReducedMotion();
  const container = useRef<HTMLDivElement>(null);
  const messages = useRef<HTMLDivElement>(null);

  const steps = useMemo(() => scheduleSteps(demo.steps), [demo]);
  const duration = steps[steps.length - 1].endsAt;
  const elapsed = reducedMotion ? duration : Math.min(playedMs, duration);
  const finished = elapsed >= duration;
  const playing = onScreen && !finished;

  useEffect(() => {
    if (!container.current) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { threshold: 0.3 });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setPlayedMs((played) => played + TICK_MS), TICK_MS);
    return () => clearInterval(timer);
  }, [playing]);

  useEffect(() => {
    if (playing && messages.current) messages.current.scrollTop = messages.current.scrollHeight;
  }, [playing, elapsed]);

  function play(next: typeof demo) {
    setDemo(next);
    setPlayedMs(0);
    messages.current?.scrollTo({ top: 0 });
  }

  return (
    <div ref={container}>
      <Stack gap="md">
        <Cluster gap="sm" role="group" aria-label="Exemplos de conversa">
          {chatDemos.map((option) => (
            <Button
              key={option.id}
              size="sm"
              tone={option.id === demo.id ? "primary" : "secondary"}
              aria-pressed={option.id === demo.id}
              onClick={() => play(option)}
            >
              {option.label}
            </Button>
          ))}
        </Cluster>
        <ChatWindow
          label={`Exemplo de conversa: ${demo.label}`}
          draft={typedDraft(steps, elapsed)}
          messagesRef={messages}
        >
          {steps.map((step, index) => (
            <ChatStepView key={`${demo.id}-${index}`} step={step} elapsed={elapsed} />
          ))}
        </ChatWindow>
        <Cluster justify="between" gap="md">
          <Text size="caption" tone="muted">
            Simulação com dados do SIA de dezembro de 2026. A resposta da sua IA pode variar.
          </Text>
          {!reducedMotion && (
            <Button size="sm" tone="secondary" onClick={() => (finished ? play(demo) : setPlayedMs(duration))}>
              {finished ? "Ver de novo" : "Pular animação"}
            </Button>
          )}
        </Cluster>
      </Stack>
    </div>
  );
}
