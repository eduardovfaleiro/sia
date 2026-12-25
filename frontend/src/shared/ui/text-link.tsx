import Link from "next/link";
import type { ReactNode } from "react";
import { VisuallyHidden } from "./text";

type TextLinkProps = {
  href: string;
  external?: boolean;
  file?: boolean;
  children: ReactNode;
};

const linkClasses = "font-bold underline decoration-2 underline-offset-4 hover:bg-accent hover:text-accent-ink";

export function TextLink({ href, external = false, file = false, children }: TextLinkProps) {
  if (file) {
    return (
      <a href={href} className={linkClasses}>
        {children}
      </a>
    );
  }

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={linkClasses}>
        {children}
        <span aria-hidden="true"> ↗</span>
        <VisuallyHidden> (abre em nova aba)</VisuallyHidden>
      </a>
    );
  }

  return (
    <Link href={href} className={linkClasses}>
      {children}
    </Link>
  );
}
