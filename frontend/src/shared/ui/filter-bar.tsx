import type { ReactNode } from "react";

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="hidden flex-col gap-3 sm:flex xl:flex-row xl:flex-wrap xl:items-center xl:justify-between">
      {children}
    </div>
  );
}

export function PhoneToolbar({ children }: { children: ReactNode }) {
  return (
    <div className="below-header sticky z-20 -mx-4 -my-2 flex items-center gap-2 bg-surface px-4 py-2 sm:hidden">
      {children}
    </div>
  );
}
