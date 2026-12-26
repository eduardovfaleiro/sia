import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { VisuallyHidden } from "./text";

type ButtonTone = "primary" | "secondary" | "inverse";
type ButtonSize = "sm" | "md" | "lg";

const toneClasses: Record<ButtonTone, string> = {
  primary: "bg-accent text-accent-ink",
  secondary: "bg-surface text-ink",
  inverse: "bg-ink text-surface",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 text-caption",
  md: "min-h-11 w-full px-4 text-body sm:w-auto",
  lg: "min-h-12 w-full px-4 text-body sm:min-h-14 sm:w-auto sm:px-6 sm:text-lead",
};

function buttonClasses(tone: ButtonTone, size: ButtonSize) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-control edge-strong shadow-raised-sm pressable",
    "font-bold label-case cursor-pointer select-none text-center",
    "disabled:cursor-not-allowed disabled:opacity-60",
    toneClasses[tone],
    sizeClasses[size],
  );
}

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style"> & {
  tone?: ButtonTone;
  size?: ButtonSize;
};

export function Button({ tone = "primary", size = "md", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClasses(tone, size)} {...rest} />;
}

type ButtonLinkProps = {
  href: string;
  external?: boolean;
  file?: boolean;
  tone?: ButtonTone;
  size?: ButtonSize;
  onClick?: () => void;
  children: ReactNode;
};

export function ButtonLink({
  href,
  external = false,
  file = false,
  tone = "primary",
  size = "md",
  onClick,
  children,
}: ButtonLinkProps) {
  const className = buttonClasses(tone, size);

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className} onClick={onClick}>
        {children}
        <span aria-hidden="true">↗</span>
        <VisuallyHidden> (abre em nova aba)</VisuallyHidden>
      </a>
    );
  }

  if (file) {
    return (
      <a href={href} className={className} onClick={onClick}>
        {children}
      </a>
    );
  }

  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
