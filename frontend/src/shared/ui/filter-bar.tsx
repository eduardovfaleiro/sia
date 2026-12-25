import type { ReactNode } from "react";

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:flex sm:flex-wrap sm:items-end">{children}</div>;
}
