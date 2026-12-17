import { Box } from "@/shared/ui";
import { countryName } from "../oportunidades.format";
import { hrefFor } from "../oportunidades.search-params";
import type { OportunidadesFilterOptions, OportunidadesFilters as Filters } from "../oportunidades.types";
import { CountryMenu, type CountryOption } from "./country-menu";

function countryOptions(filters: Filters, options: OportunidadesFilterOptions | null): CountryOption[] {
  const counts = options?.countries ?? [];
  const listed =
    filters.country && !counts.some((c) => c.code === filters.country)
      ? [...counts, { code: filters.country, total: 0 }]
      : counts;

  return [
    { value: "", name: "Todos os países", total: null, href: hrefFor({ country: null }) },
    ...listed.map(({ code, total }) => ({
      value: code,
      name: countryName(code),
      total,
      href: hrefFor({ country: code }),
    })),
  ];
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
      <div className="max-w-md">
        <label htmlFor="filtro-pais" className="mb-2 block text-caption font-bold label-case">
          País
        </label>
        <CountryMenu id="filtro-pais" options={countryOptions(filters, options)} value={filters.country ?? ""} />
      </div>
    </Box>
  );
}
