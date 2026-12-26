"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

export type FilterMenuOption = { value: string; name: string; total: number | null; href: string };

type FilterMenuProps = {
  label: string;
  options: FilterMenuOption[];
  value: string;
  search?: { label: string; placeholder: string; empty: string };
};

const optionClasses =
  "flex items-center justify-between gap-3 px-3 py-2 font-bold no-underline outline-none hover:bg-accent focus-visible:bg-accent";

function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function FilterMenu({ label, options, value, search }: FilterMenuProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();
  const listId = useId();
  const selected = options.find((option) => option.value === value) ?? options[0];
  const matches = options.filter((option) => normalize(option.name).includes(normalize(query)));

  useEffect(() => {
    if (!open) return;

    function closeOnOutsideClick(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    if (searchRef.current) searchRef.current.focus();
    else listRef.current?.querySelector<HTMLAnchorElement>("a[aria-current]")?.focus();
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [open]);

  function toggle() {
    setQuery("");
    setOpen((isOpen) => !isOpen);
  }

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function links(): HTMLAnchorElement[] {
    return [...(listRef.current?.querySelectorAll<HTMLAnchorElement>("a") ?? [])];
  }

  function handleSearchKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      links()[0]?.focus();
    }
    if (event.key === "Enter" && matches[0]) {
      event.preventDefault();
      setOpen(false);
      router.push(matches[0].href, { scroll: false });
    }
  }

  function handleListKeys(event: KeyboardEvent<HTMLUListElement>) {
    const all = links();
    const current = all.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowUp" && current <= 0 && searchRef.current) {
      event.preventDefault();
      searchRef.current?.focus();
      return;
    }
    const targets: Record<string, number> = {
      ArrowDown: Math.min(current + 1, all.length - 1),
      ArrowUp: Math.max(current - 1, 0),
      Home: 0,
      End: all.length - 1,
    };
    if (event.key in targets) {
      event.preventDefault();
      all[targets[event.key]]?.focus();
    }
  }

  return (
    <div className="min-w-0 sm:min-w-36">
      <label id={`${id}-label`} htmlFor={id} className="sr-only">
        {label}
      </label>
      <div
        ref={containerRef}
        className="relative"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) close();
        }}
        onBlur={(event) => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
      >
        <button
          ref={buttonRef}
          id={id}
          type="button"
          aria-labelledby={`${id}-label ${id}`}
          aria-expanded={open}
          aria-controls={listId}
          onClick={toggle}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-control edge-thin bg-surface px-3 text-left text-caption font-bold text-ink"
        >
          <span className="truncate">{value === options[0]?.value && value === "" ? label : selected?.name}</span>
          <span aria-hidden="true">{open ? "▴" : "▾"}</span>
        </button>
        {open && (
          <div
            id={listId}
            className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-control edge-strong bg-surface text-ink shadow-raised"
          >
            {search && (
              <input
                ref={searchRef}
                type="text"
                enterKeyHint="go"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleSearchKeys}
                placeholder={search.placeholder}
                aria-label={search.label}
                autoComplete="off"
                className="block w-full border-b-2 border-line bg-surface-muted px-3 py-2 font-bold text-ink outline-none placeholder:font-regular placeholder:text-ink-muted focus-visible:bg-accent"
              />
            )}
            {matches.length > 0 ? (
              <ul ref={listRef} onKeyDown={handleListKeys} className="max-h-72 overflow-y-auto">
                {matches.map((option) => {
                  const current = option.value === value;
                  return (
                    <li key={option.value} className="border-b-2 border-line last:border-b-0">
                      <Link
                        href={option.href}
                        scroll={false}
                        prefetch={false}
                        aria-current={current ? "true" : undefined}
                        onClick={close}
                        className={`${optionClasses} ${current ? "bg-accent" : ""}`}
                      >
                        <span>{option.name}</span>
                        {option.total !== null && <span className="font-mono font-regular">{option.total}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p role="status" className="px-3 py-3 text-caption text-ink-muted">
                {search?.empty}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
