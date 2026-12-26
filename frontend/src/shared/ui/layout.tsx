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

type ContainerProps = { page?: boolean; reading?: boolean; children: ReactNode };

export function Container({ page = false, reading = false, children }: ContainerProps) {
  return (
    <div className={cx("mx-auto w-full max-w-content px-4 sm:px-6", page && "py-6 sm:py-10")}>
      {reading ? <div className="max-w-reading">{children}</div> : children}
    </div>
  );
}

export function Split({ align = "start", children }: { align?: "start" | "center"; children: ReactNode }) {
  return <div className={cx("grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-10", alignClasses[align])}>{children}</div>;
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
  align?: "center" | "start" | "baseline" | "stretch";
  nowrap?: boolean;
};

const justifyClasses = { start: "justify-start", between: "justify-between", end: "justify-end" };
const alignClasses = {
  center: "items-center",
  start: "items-start",
  baseline: "items-baseline",
  stretch: "items-stretch",
};

export function Cluster({
  as: Element = "div",
  gap = "sm",
  justify = "start",
  align = "center",
  nowrap = false,
  ...rest
}: ClusterProps) {
  return (
    <Element
      className={cx(nowrap ? "flex" : "flex flex-wrap", gapClasses[gap], justifyClasses[justify], alignClasses[align])}
      {...rest}
    />
  );
}

const screenClasses = { phone: "sm:hidden", desktop: "hidden sm:block" };

export function OnlyOn({ screen, children }: { screen: keyof typeof screenClasses; children: ReactNode }) {
  return <div className={screenClasses[screen]}>{children}</div>;
}

type GridProps = LayoutAttributes & {
  as?: "div" | "ol" | "ul";
  columns?: 1 | 2 | 3 | "thirds";
  gap?: Gap;
};

const columnClasses = {
  1: "grid-cols-1",
  2: "grid-cols-1 md:grid-cols-2",
  3: "grid-cols-1 md:grid-cols-2 xl:grid-cols-3",
  thirds: "grid-cols-1 lg:grid-cols-3",
};

export function Grid({ as: Element = "div", columns = 2, gap = "md", ...rest }: GridProps) {
  return <Element className={cx("grid", columnClasses[columns], gapClasses[gap])} {...rest} />;
}
