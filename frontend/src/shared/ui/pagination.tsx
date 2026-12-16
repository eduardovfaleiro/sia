import Link from "next/link";
import { cx } from "./cx";
import { paginationRange } from "./pagination-range";

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  hrefForPage: (page: number) => string;
};

type StepProps = {
  href: string | null;
  label: string;
  symbol: string;
  rel: "prev" | "next";
};

const cellClasses = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-3 font-mono font-bold";
const linkClasses = cx(cellClasses, "edge-strong bg-surface text-ink shadow-raised-sm pressable");
const currentClasses = cx(cellClasses, "edge-strong bg-accent text-accent-ink");
const disabledClasses = cx(cellClasses, "edge-thin bg-surface-muted text-ink-muted");

function Step({ href, label, symbol, rel }: StepProps) {
  const content = (
    <>
      <span aria-hidden="true">{symbol}</span>
      <span className="sr-only">{label}</span>
    </>
  );

  if (href === null) {
    return (
      <span className={disabledClasses} aria-disabled="true">
        {content}
      </span>
    );
  }

  return (
    <Link href={href} className={linkClasses} rel={rel}>
      {content}
    </Link>
  );
}

export function Pagination({ currentPage, totalPages, hrefForPage }: PaginationProps) {
  if (totalPages <= 1) return null;

  const previous = currentPage > 1 ? hrefForPage(Math.min(currentPage - 1, totalPages)) : null;
  const next = currentPage < totalPages ? hrefForPage(currentPage + 1) : null;

  return (
    <nav aria-label="Paginação">
      <ul className="flex flex-wrap items-center gap-2 sm:gap-3">
        <li>
          <Step href={previous} label="Página anterior" symbol="←" rel="prev" />
        </li>
        {paginationRange(currentPage, totalPages).map((item, index) =>
          item === "gap" ? (
            <li key={`gap-${index}`} aria-hidden="true" className="px-1 font-mono font-bold">
              …
            </li>
          ) : (
            <li key={item}>
              {item === currentPage ? (
                <span className={currentClasses} aria-current="page">
                  <span className="sr-only">Página </span>
                  {item}
                </span>
              ) : (
                <Link href={hrefForPage(item)} className={linkClasses}>
                  <span className="sr-only">Página </span>
                  {item}
                </Link>
              )}
            </li>
          ),
        )}
        <li>
          <Step href={next} label="Próxima página" symbol="→" rel="next" />
        </li>
      </ul>
    </nav>
  );
}
