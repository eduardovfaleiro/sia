import Link from "next/link";
import { cx } from "./cx";
import { ScrollRow } from "./scroll-row";

export type Tab = { href: string; label: string; count?: number; current: boolean };

const MAX_FITTING_TABS = 4;

type TabsProps = { label: string; tabs: Tab[]; layout?: "grid" | "row" };

export function Tabs({ label, tabs, layout = "grid" }: TabsProps) {
  const row = layout === "row";
  const scrolls = row && tabs.length > MAX_FITTING_TABS;

  const items = tabs.map((tab) => (
    <li
      key={tab.href}
      className={cx(
        "flex",
        scrolls ? "shrink-0 grow" : "min-w-0",
        row && !scrolls && "flex-auto",
        row || tabs.length <= 3
          ? "not-first:-ml-0.5"
          : "even:-ml-0.5 nth-[n+3]:-mt-0.5 sm:not-first:-ml-0.5 sm:nth-[n+3]:mt-0",
        tab.current && "relative z-10",
      )}
    >
      <Link
        href={tab.href}
        scroll={false}
        aria-current={tab.current ? "page" : undefined}
        className={cx(
          "flex min-h-11 w-full rounded-control items-center justify-center gap-2 py-1 text-center text-caption font-bold no-underline select-none sm:px-3",
          row ? "px-1 whitespace-nowrap" : "px-2 label-case",
          tab.current ? "bg-ink text-surface edge-thin" : "bg-surface text-ink-muted edge-thin hover:text-ink",
        )}
      >
        <span>{tab.label}</span>
        {tab.count !== undefined && <span className="font-mono font-regular">{tab.count}</span>}
      </Link>
    </li>
  ));

  return (
    <nav aria-label={label} className={row ? "min-w-0 flex-1" : undefined}>
      {scrolls ? (
        <ScrollRow current={tabs.find((tab) => tab.current)?.href}>{items}</ScrollRow>
      ) : (
        <ul className={row ? "flex w-full" : cx("grid sm:flex", tabs.length > 3 ? "grid-cols-2" : "grid-cols-3")}>
          {items}
        </ul>
      )}
    </nav>
  );
}
