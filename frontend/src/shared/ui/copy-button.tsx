"use client";

import { useEffect, useState } from "react";
import { cx } from "./cx";

type CopyState = "idle" | "copied" | "failed";

const FEEDBACK_MS = 2_000;

const icons: Record<CopyState, string> = {
  idle: "M8 8H20V20H8ZM16 8V4H4V16H8",
  copied: "M4 13L10 19L20 6",
  failed: "M6 6L18 18M18 6L6 18",
};

const feedback: Record<CopyState, string> = {
  idle: "",
  copied: "Copiado!",
  failed: "Selecione o texto para copiar.",
};

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <span className="shrink-0">
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={copy}
        className="grid size-11 cursor-pointer place-items-center text-ink-muted hover:text-ink"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          strokeLinejoin="round"
          strokeLinecap="round"
          className="size-5 fill-none stroke-current stroke-2"
        >
          <path d={icons[state]} />
        </svg>
      </button>
      <span
        role="status"
        className={cx(
          "absolute right-0 bottom-full mb-1 bg-ink px-2 py-1 text-caption font-bold whitespace-nowrap text-surface",
          state === "idle" && "sr-only",
        )}
      >
        {feedback[state]}
      </span>
    </span>
  );
}
