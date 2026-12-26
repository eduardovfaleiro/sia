"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export function ScrollRow({ current, children }: { current?: string; children: ReactNode }) {
  const rowRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const item = row?.querySelector("[aria-current]");
    if (!row || !item) return;

    const rowBox = row.getBoundingClientRect();
    const itemBox = item.getBoundingClientRect();
    row.scrollLeft += itemBox.left + itemBox.width / 2 - (rowBox.left + rowBox.width / 2);
  }, [current]);

  return (
    <ul
      ref={rowRef}
      onFocus={(event) => event.target.scrollIntoView({ block: "nearest", inline: "nearest" })}
      className="scrollbar-hidden -m-1.5 flex scroll-px-1.5 overflow-x-auto overscroll-x-contain p-1.5"
    >
      {children}
    </ul>
  );
}
