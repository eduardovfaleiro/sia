"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export type CountryOption = { value: string; name: string; total: number | null; href: string };

type CountryMenuProps = {
  id: string;
  options: CountryOption[];
  value: string;
};

const optionClasses =
  "flex items-center justify-between gap-3 px-3 py-2 font-bold no-underline outline-none hover:bg-accent focus-visible:bg-accent";

export function CountryMenu({ id, options, value }: CountryMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    containerRef.current?.querySelector<HTMLElement>('[aria-current="true"], a')?.focus();
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
    const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>("a")];
    const current = links.indexOf(document.activeElement as HTMLAnchorElement);
    const targets: Record<string, number> = {
      ArrowDown: Math.min(current + 1, links.length - 1),
      ArrowUp: Math.max(current - 1, 0),
      Home: 0,
      End: links.length - 1,
    };
    if (event.key in targets) {
      event.preventDefault();
      links[targets[event.key]]?.focus();
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) close();
      }}
    >
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((isOpen) => !isOpen)}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-control edge-strong bg-surface px-3 text-left font-bold text-ink shadow-raised-sm"
      >
        <span className="truncate">{selected?.name}</span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <ul
          id={listId}
          onKeyDown={moveFocus}
          className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-box edge-strong bg-surface text-ink shadow-raised"
        >
          {options.map((option) => {
            const current = option.value === value;
            return (
              <li key={option.value} className="border-b-2 border-line last:border-b-0">
                <Link
                  href={option.href}
                  scroll={false}
                  prefetch={false}
                  aria-current={current ? "true" : undefined}
                  onClick={() => setOpen(false)}
                  className={`${optionClasses} ${current ? "bg-accent" : ""}`}
                >
                  <span>{option.name}</span>
                  {option.total !== null && <span className="font-mono font-regular">{option.total}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
