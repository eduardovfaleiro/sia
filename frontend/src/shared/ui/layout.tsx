import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

type Gap = "xs" | "sm" | "md" | "lg" | "xl";

const gapClasses: Record<Gap, string> = {
  xs: "gap-1",
  sm: "gap-2",
  md: "gap-4",
  lg: "gap-6",
  xl: "gap-10",
};

type LayoutAttributes = Omit<HTMLAttributes<HTMLElement>, "className" | "style">;

export function Container({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-content px-4 sm:px-6">{children}</div>;
}

type StackProps = LayoutAttributes & {
  as?: "div" | "section" | "ol" | "ul" | "main" | "nav";
  gap?: Gap;
  align?: "stretch" | "start";
};

export function Stack({ as: Element = "div", gap = "md", align = "stretch", ...rest }: StackProps) {
  return (
    <Element
      className={cx("flex flex-col", gapClasses[gap], align === "start" ? "items-start" : "items-stretch")}
      {...rest}
    />
  );
}

type ClusterProps = LayoutAttributes & {
  as?: "div" | "ul" | "ol" | "nav";
  gap?: Gap;
  justify?: "start" | "between" | "end";
  align?: "center" | "start" | "baseline";
};

const justifyClasses = { start: "justify-start", between: "justify-between", end: "justify-end" };
const alignClasses = { center: "items-center", start: "items-start", baseline: "items-baseline" };

export function Cluster({ as: Element = "div", gap = "sm", justify = "start", align = "center", ...rest }: ClusterProps) {
  return (
    <Element
      className={cx("flex flex-wrap", gapClasses[gap], justifyClasses[justify], alignClasses[align])}
      {...rest}
    />
  );
}

type GridProps = LayoutAttributes & {
  as?: "div" | "ol" | "ul";
  columns?: 1 | 2 | 3;
  gap?: Gap;
};

const columnClasses = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-3",
};

export function Grid({ as: Element = "div", columns = 2, gap = "md", ...rest }: GridProps) {
  return <Element className={cx("grid", columnClasses[columns], gapClasses[gap])} {...rest} />;
}
