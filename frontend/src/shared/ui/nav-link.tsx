import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { VisuallyHidden } from "./text";

const linkClasses =
  "flex min-h-11 min-w-11 items-center justify-center gap-1 px-2 text-body whitespace-nowrap no-underline decoration-2 underline-offset-4 hover:underline sm:px-3";

type NavLinkProps = { href: string; external?: boolean; quiet?: boolean; children: ReactNode };

export function NavLink({ href, external = false, quiet = false, children }: NavLinkProps) {
  const classes = cx(linkClasses, quiet ? "font-regular" : "font-bold");

  if (!external) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={classes}>
      {children}
      <span aria-hidden="true">↗</span>
      <VisuallyHidden> (abre em nova aba)</VisuallyHidden>
    </a>
  );
}
