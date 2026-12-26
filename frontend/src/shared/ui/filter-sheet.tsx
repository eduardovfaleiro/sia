"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";
import { Button } from "./button";
import { cx } from "./cx";
import { Heading } from "./heading";

type FilterSheetProps = { activeCount: number; closeLabel: string; children: ReactNode };

export function FilterSheet({ activeCount, closeLabel, children }: FilterSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) dialogRef.current.close();
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={activeCount > 0 ? `Filtros, ${activeCount} ligados` : "Filtros"}
        onClick={() => dialogRef.current?.showModal()}
        className={cx(
          "flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-control px-2 text-caption font-bold edge-thin",
          activeCount > 0 ? "bg-accent text-accent-ink" : "bg-surface text-ink",
        )}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5 fill-none stroke-ink stroke-2">
          <path d="M1 4h14M3.5 8h9M6 12h4" />
        </svg>
        {activeCount > 0 && <span className="font-mono">{activeCount}</span>}
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Filtros"
        onClick={closeOnBackdrop}
        className="mx-0 mt-auto mb-0 max-h-10/12 w-full max-w-none flex-col overflow-hidden bg-surface text-ink edge-t-strong backdrop:bg-ink/60 open:flex sheet-enter"
      >
        <div className="flex items-center justify-between px-4 py-2">
          <Heading level={2} size="subtitle">
            Filtros
          </Heading>
          <button
            type="button"
            aria-label="Fechar filtros"
            onClick={() => dialogRef.current?.close()}
            className="-mr-3 grid size-11 cursor-pointer place-items-center text-subtitle font-bold"
          >
            ✕
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pt-2 pb-6">
          {children}
        </div>
        <div className="flex flex-col bg-surface p-4 edge-t-strong">
          <Button onClick={() => dialogRef.current?.close()}>{closeLabel}</Button>
        </div>
      </dialog>
    </>
  );
}
