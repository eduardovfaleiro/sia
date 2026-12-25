import Link from "next/link";
import { cx } from "./cx";

export type Tab = { href: string; label: string; count?: number; current: boolean };

export function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return (
    <nav aria-label={label}>
      <ul className={cx("grid sm:flex", tabs.length > 3 ? "grid-cols-2" : "grid-cols-3")}>
        {tabs.map((tab) => (
          <li
            key={tab.href}
            className={cx(
              "flex min-w-0 sm:not-first:-ml-0.5",
              tabs.length > 3 ? "even:-ml-0.5 nth-[n+3]:-mt-0.5 sm:nth-[n+3]:mt-0" : "not-first:-ml-0.5",
              tab.current && "relative z-10",
            )}
          >
            <Link
              href={tab.href}
              scroll={false}
              aria-current={tab.current ? "page" : undefined}
              className={cx(
                "flex min-h-14 w-full flex-col items-center justify-center px-1 py-2 text-center sm:flex-row sm:gap-2 sm:px-5",
                "text-caption font-bold label-case no-underline select-none",
                tab.current
                  ? "bg-accent text-accent-ink edge-strong shadow-raised-sm"
                  : "bg-surface text-ink-muted edge-thin hover:text-ink",
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && <span className="font-mono font-regular">{tab.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
