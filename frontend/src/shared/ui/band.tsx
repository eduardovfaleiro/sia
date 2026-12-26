import type { ReactNode } from "react";
import { cx } from "./cx";
import { toneClasses, type Tone } from "./tones";

type BandProps = {
  as?: "header" | "footer" | "section" | "div";
  tone?: Tone;
  edge?: "top" | "bottom";
  compact?: boolean;
  pinned?: boolean;
  children: ReactNode;
};

export function Band({
  as: Element = "div",
  tone = "surface",
  edge = "bottom",
  compact = false,
  pinned = false,
  children,
}: BandProps) {
  return (
    <Element
      className={cx(
        compact ? "py-2" : "py-4 sm:py-6",
        pinned && "sticky top-0 z-30",
        toneClasses[tone],
        edge === "top" ? "edge-t-strong" : "edge-b-strong",
      )}
    >
      {children}
    </Element>
  );
}
