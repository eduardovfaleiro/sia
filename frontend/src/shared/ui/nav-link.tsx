import Link from "next/link";
import type { ReactNode } from "react";
import { VisuallyHidden } from "./text";

const linkClasses =
  "flex min-h-11 items-center gap-1 px-2 text-body font-bold whitespace-nowrap no-underline decoration-2 underline-offset-4 hover:underline sm:px-3";

type NavLinkProps = { href: string; external?: boolean; children: ReactNode };

export function NavLink({ href, external = false, children }: NavLinkProps) {
  if (!external) {
    return (
      <Link href={href} className={linkClasses}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkClasses}>
      {children}
      <span aria-hidden="true">↗</span>
      <VisuallyHidden> (abre em nova aba)</VisuallyHidden>
    </a>
  );
}
