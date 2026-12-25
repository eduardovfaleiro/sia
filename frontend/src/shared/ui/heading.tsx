import type { ReactNode } from "react";
import { cx } from "./cx";

type HeadingSize = "display" | "title" | "subtitle";

type HeadingProps = {
  level: 1 | 2 | 3;
  size?: HeadingSize;
  id?: string;
  children: ReactNode;
};

const defaultSizes: Record<HeadingProps["level"], HeadingSize> = {
  1: "display",
  2: "title",
  3: "subtitle",
};

const sizeClasses: Record<HeadingSize, string> = {
  display: "text-display font-heavy heading-case",
  title: "text-title font-heavy heading-case",
  subtitle: "text-subtitle font-bold",
};

export function Heading({ level, size = defaultSizes[level], id, children }: HeadingProps) {
  const Element = `h${level}` as const;
  return (
    <Element id={id} className={cx("font-display text-balance wrap-anywhere", sizeClasses[size])}>
      {children}
    </Element>
  );
}
