import Link from "next/link";
import { cx } from "./cx";
import type { FilterMenuOption } from "./filter-menu";
import { Text, VisuallyHidden } from "./text";

type ChoiceLinksProps = { label: string; options: FilterMenuOption[]; value: string };

export function ChoiceLinks({ label, options, value }: ChoiceLinksProps) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <Text weight="bold">{label}</Text>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => {
          const current = option.value === value;
          return (
            <li key={option.value}>
              <Link
                href={option.href}
                scroll={false}
                prefetch={false}
                aria-current={current ? "true" : undefined}
                className={cx(
                  "flex min-h-11 items-center gap-2 rounded-control px-3 text-caption font-bold no-underline select-none edge-thin",
                  current ? "bg-ink text-surface" : "bg-surface text-ink",
                )}
              >
                {option.name}
                {option.total !== null && <span className="font-mono font-regular">{option.total}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RemovableChips({ chips }: { chips: { label: string; href: string }[] }) {
  return (
    <ul aria-label="Filtros ligados" className="flex flex-wrap gap-2">
      {chips.map(({ label, href }) => (
        <li key={label}>
          <Link
            href={href}
            scroll={false}
            className="flex min-h-11 items-center gap-2 rounded-control bg-accent px-3 text-caption font-bold text-accent-ink no-underline edge-thin"
          >
            <VisuallyHidden>Tirar filtro: </VisuallyHidden>
            {label}
            <span aria-hidden="true">✕</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
