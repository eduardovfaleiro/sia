"use client";

import { useId, useRef, useState, type MouseEvent } from "react";
import { NavLink } from "./nav-link";

export type NavMenuItem = { label: string; href: string; external?: boolean };

export function NavMenu({ label, items }: { label: string; items: NavMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();

  function closeOnChoice(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as Element).closest("a")) menuRef.current?.hidePopover();
  }

  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-expanded={open}
        aria-controls={id}
        className="menu-anchor flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1 px-2 text-body font-bold whitespace-nowrap"
      >
        {label}
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      <div
        ref={menuRef}
        id={id}
        popover="auto"
        onToggle={(event) => setOpen(event.newState === "open")}
        onClick={closeOnChoice}
        className="below-anchor min-w-40 bg-surface text-ink edge-strong shadow-raised-sm sm:hidden"
      >
        <ul>
          {items.map((item) => (
            <li key={item.href} className="border-b-2 border-line last:border-b-0">
              <NavLink href={item.href} external={item.external}>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
