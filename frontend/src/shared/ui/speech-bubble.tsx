import type { ReactNode } from "react";

export function SpeechBubble({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-w-0 flex-1 px-5 py-4 text-ink sm:px-6 sm:py-5">
      <span aria-hidden="true" className="absolute inset-0 -rotate-2 rounded-bubble bg-surface edge-strong">
        <span className="absolute top-1/2 -left-2.5 size-4 -translate-y-1/2 rotate-45 border-b-3 border-l-3 border-line bg-surface" />
      </span>
      <div className="relative">{children}</div>
    </div>
  );
}
