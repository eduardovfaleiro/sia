import type { ReactNode } from "react";
import { cx } from "./cx";
import { toneClasses, type Tone } from "./tones";

type BadgeProps = {
  tone?: Tone;
  children: ReactNode;
};

export function Badge({ tone = "surface", children }: BadgeProps) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-control edge-thin px-2 py-0.5",
        "font-mono text-caption font-bold label-case whitespace-nowrap",
        toneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}
