import Link from "next/link";
import type { ReactNode } from "react";
import { Box, VisuallyHidden } from "@/shared/ui";
import { countryName } from "../oportunidades.format";
import { statusFilterLabels } from "../oportunidades.labels";
import { hrefFor } from "../oportunidades.search-params";
import type {
  OportunidadeStatusFilter,
  OportunidadesFilterOptions,
  OportunidadesFilters as Filters,
} from "../oportunidades.types";
import { CountrySelect, type CountryOption } from "./country-select";

const STATUS_ORDER: OportunidadeStatusFilter[] = ["em_aberto", "encerradas", "todas"];

const optionBase =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap px-4 text-caption font-bold label-case no-underline select-none";
const segmentLayout = "min-w-0 flex-1 flex-col gap-0 px-1 py-1 sm:flex-none sm:flex-row sm:gap-2 sm:px-4 sm:py-0";
const optionOn = "relative z-10 bg-accent text-accent-ink edge-strong shadow-raised-sm";
const optionOff = "bg-surface text-ink-muted edge-thin hover:text-ink";

function FilterLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  const className = "mb-2 block text-caption font-bold label-case";
  return htmlFor ? (
    <label htmlFor={htmlFor} className={className}>
      {children}
    </label>
  ) : (
    <span className={className}>{children}</span>
  );
}

function StatusControl({ filters, options }: { filters: Filters; options: OportunidadesFilterOptions | null }) {
  return (
    <div>
      <FilterLabel>Situação</FilterLabel>
      <nav aria-label="Situação" className="flex">
        {STATUS_ORDER.map((status, index) => {
          const active = filters.status === status;
          return (
            <Link
              key={status}
              href={hrefFor({ ...filters, status })}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={[optionBase, segmentLayout, index > 0 && "-ml-0.5", active ? optionOn : optionOff]
                .filter(Boolean)
                .join(" ")}
            >
              {statusFilterLabels[status]}
              {options && <span className="font-mono font-regular opacity-75">{options.statuses[status]}</span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function countryOptions(filters: Filters, options: OportunidadesFilterOptions | null): CountryOption[] {
  const counts = options?.countries ?? [];
  const listed = filters.country && !counts.some((c) => c.code === filters.country)
    ? [...counts, { code: filters.country, total: 0 }]
    : counts;

  return [
    { value: "", label: "Todos os países", href: hrefFor({ ...filters, country: null }) },
    ...listed.map(({ code, total }) => ({
      value: code,
      label: `${countryName(code)} (${total})`,
      href: hrefFor({ ...filters, country: code }),
    })),
  ];
}

function ScholarshipToggle({ filters }: { filters: Filters }) {
  const active = filters.scholarshipOnly;
  return (
    <div>
      <FilterLabel>Bolsa</FilterLabel>
      <Link
        href={hrefFor({ ...filters, scholarshipOnly: !active })}
        scroll={false}
        className={[optionBase, "w-full sm:w-auto", active ? optionOn : optionOff].join(" ")}
      >
        <span aria-hidden="true" className="grid size-4.5 place-items-center edge-thin bg-surface text-ink">
          {active ? "✓" : ""}
        </span>
        Com bolsa
        <VisuallyHidden>{active ? " (ligado)" : " (desligado)"}</VisuallyHidden>
      </Link>
    </div>
  );
}

export function OportunidadesFilters({
  filters,
  options,
}: {
  filters: Filters;
  options: OportunidadesFilterOptions | null;
}) {
  return (
    <Box as="section" tone="muted" border="thin" aria-label="Filtros">
      <div className="grid gap-4 sm:grid-cols-[auto_1fr_auto] sm:items-end sm:gap-6">
        <StatusControl filters={filters} options={options} />
        <div>
          <FilterLabel htmlFor="filtro-pais">País</FilterLabel>
          <CountrySelect id="filtro-pais" options={countryOptions(filters, options)} value={filters.country ?? ""} />
        </div>
        <ScholarshipToggle filters={filters} />
      </div>
    </Box>
  );
}
