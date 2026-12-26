import type { ReactNode } from "react";

export function Disclosure({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="rounded-box bg-surface edge-thin">
      <summary className="cursor-pointer p-3 font-bold select-none sm:p-4">{summary}</summary>
      <div className="p-3 pt-0 sm:p-4 sm:pt-0">{children}</div>
    </details>
  );
}
