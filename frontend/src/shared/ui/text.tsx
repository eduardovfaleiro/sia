import type { ReactNode } from "react";
import { cx } from "./cx";

type TextProps = {
  as?: "p" | "span" | "div" | "small";
  size?: "caption" | "body" | "lead";
  tone?: "default" | "muted";
  weight?: "regular" | "bold";
  font?: "sans" | "mono";
  label?: boolean;
  children: ReactNode;
};

const sizeClasses = { caption: "text-caption", body: "text-body", lead: "text-lead" };
const toneClasses = { default: "", muted: "text-ink-muted" };
const weightClasses = { regular: "font-regular", bold: "font-bold" };
const fontClasses = { sans: "font-sans", mono: "font-mono" };

export function Text({
  as: Element = "p",
  size = "body",
  tone = "default",
  weight = "regular",
  font = "sans",
  label = false,
  children,
}: TextProps) {
  return (
    <Element
      className={cx(
        "text-pretty",
        sizeClasses[size],
        toneClasses[tone],
        weightClasses[weight],
        fontClasses[font],
        label && "label-case",
      )}
    >
      {children}
    </Element>
  );
}

export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
