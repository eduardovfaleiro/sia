import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "./cx";

type BoardCardProps = {
  href: string;
  kicker: string;
  status: string;
  urgent?: boolean;
  muted?: boolean;
  title: string;
  children?: ReactNode;
};

export function BoardCard({ href, kicker, status, urgent = false, muted = false, title, children }: BoardCardProps) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-box bg-surface edge-strong transition-shadow hover:shadow-raised">
      <div className="flex items-stretch justify-between bg-ink font-mono text-caption font-bold label-case text-surface">
        <span className="px-4 py-2">{kicker}</span>
        <span
          className={cx(
            "px-4 py-2 text-right",
            urgent && "bg-danger text-danger-ink",
            muted && "text-neutral",
            !urgent && !muted && "text-accent",
          )}
        >
          {status}
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-between gap-4 p-4">
        <h2 className="text-lead font-bold text-balance wrap-anywhere">
          <Link href={href} className="no-underline group-hover:underline after:absolute after:inset-0">
            {title}
          </Link>
        </h2>
        {children}
      </div>
    </article>
  );
}
