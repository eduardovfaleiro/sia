import Link from "next/link";
import { cx } from "./cx";
import { VisuallyHidden } from "./text";

type CheckLinkProps = {
  href: string;
  checked: boolean;
  label: string;
  count?: number;
};

export function CheckLink({ href, checked, label, count }: CheckLinkProps) {
  return (
    <Link
      href={href}
      scroll={false}
      className={cx(
        "flex min-h-11 items-center gap-2 px-2 text-caption sm:px-3 font-bold label-case no-underline select-none",
        "rounded-control",
        checked ? "bg-accent text-accent-ink edge-thin" : "bg-surface text-ink edge-thin",
      )}
    >
      <span
        aria-hidden="true"
        className="grid size-4.5 shrink-0 place-items-center rounded-control edge-thin bg-surface text-ink"
      >
        {checked ? "✓" : ""}
      </span>
      {label}
      {count !== undefined && <span className="ml-auto font-mono font-regular">{count}</span>}
      <VisuallyHidden>{checked ? " (ligado)" : " (desligado)"}</VisuallyHidden>
    </Link>
  );
}
