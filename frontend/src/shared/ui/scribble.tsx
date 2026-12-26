import type { ReactNode } from "react";

export function Scribble({ children }: { children: ReactNode }) {
  return <span className="scribble">{children}</span>;
}
