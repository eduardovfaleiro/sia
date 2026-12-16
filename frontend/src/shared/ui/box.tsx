import type { HTMLAttributes } from "react";
import { cx } from "./cx";
import { toneClasses, type Tone } from "./tones";

type BoxElement = "div" | "section" | "article" | "aside" | "li";
type BoxPadding = "none" | "sm" | "md" | "lg";
type BoxBorder = "strong" | "thin" | "none";

type BoxProps = Omit<HTMLAttributes<HTMLElement>, "className" | "style"> & {
  as?: BoxElement;
  tone?: Tone;
  padding?: BoxPadding;
  border?: BoxBorder;
  elevated?: boolean;
};

const paddingClasses: Record<BoxPadding, string> = {
  none: "",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-6",
  lg: "p-6 sm:p-10",
};

const borderClasses: Record<BoxBorder, string> = {
  strong: "edge-strong",
  thin: "edge-thin",
  none: "",
};

export function Box({
  as: Element = "div",
  tone = "surface",
  padding = "md",
  border = "strong",
  elevated = false,
  ...rest
}: BoxProps) {
  return (
    <Element
      className={cx(
        "rounded-box",
        toneClasses[tone],
        paddingClasses[padding],
        borderClasses[border],
        elevated && "shadow-raised",
      )}
      {...rest}
    />
  );
}
