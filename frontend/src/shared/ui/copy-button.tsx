"use client";

import { useState } from "react";
import { Button } from "./button";

type CopyState = "idle" | "copied" | "failed";

type CopyButtonProps = {
  text: string;
  label?: string;
};

const feedback: Record<CopyState, string> = {
  idle: "",
  copied: "Copiado para a área de transferência.",
  failed: "Não foi possível copiar. Selecione o texto e copie manualmente.",
};

export function CopyButton({ text, label = "Copiar" }: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <Button tone="inverse" size="sm" onClick={copy}>
        {state === "copied" ? "Copiado!" : label}
      </Button>
      <span role="status" className="text-caption">
        {feedback[state]}
      </span>
    </span>
  );
}
