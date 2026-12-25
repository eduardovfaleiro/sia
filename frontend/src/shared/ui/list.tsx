import type { ReactNode } from "react";
import { cx } from "./cx";

export function List({ ordered = false, children }: { ordered?: boolean; children: ReactNode }) {
  const Element = ordered ? "ol" : "ul";
  return (
    <Element className={cx("flex flex-col gap-2 pl-6 wrap-anywhere marker:font-bold", ordered ? "list-decimal" : "list-disc")}>
      {children}
    </Element>
  );
}
