import type { ReactNode } from "react";
import { cx } from "./cx";
import { toneClasses, type Tone } from "./tones";

type BandProps = {
  as?: "header" | "footer" | "section" | "div";
  tone?: Tone;
  edge?: "top" | "bottom";
  children: ReactNode;
};

export function Band({ as: Element = "div", tone = "surface", edge = "bottom", children }: BandProps) {
  return (
    <Element className={cx("py-4 sm:py-6", toneClasses[tone], edge === "top" ? "edge-t-strong" : "edge-b-strong")}>
      {children}
    </Element>
  );
}
