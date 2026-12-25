import { Box, CheckLink, FilterBar, FilterMenu, Stack, Tabs, Text, type FilterMenuOption } from "@/shared/ui";
import { countryName } from "../oportunidades.format";
import { kindLabels, languageLabels, statusFilterLabels, UNPROCESSED_EXPLANATION } from "../oportunidades.labels";
import { filtersForKind, hrefFor, KIND_FILTERS, KINDS, STATUS_FILTERS } from "../oportunidades.search-params";
import type { OportunidadesFilterOptions, OportunidadesFilters as Filters } from "../oportunidades.types";

type Options = OportunidadesFilterOptions | null;

function withSelected<T extends { code: string; total: number }>(counts: T[], selected: T["code"] | null) {
  if (!selected || counts.some((count) => count.code === selected)) return counts;
  return [...counts, { code: selected, total: 0 }];
}

function statusOptions(filters: Filters, options: Options): FilterMenuOption[] {
  return STATUS_FILTERS.map((status) => ({
    value: status,
    name: statusFilterLabels[status],
    total: options?.statuses[status] ?? null,
    href: hrefFor({ ...filters, status }),
  }));
}

function countryOptions(filters: Filters, options: Options): FilterMenuOption[] {
  return [
    { value: "", name: "Todos os países", total: null, href: hrefFor({ ...filters, country: null }) },
    ...withSelected(options?.countries ?? [], filters.country).map(({ code, total }) => ({
      value: code,
      name: countryName(code),
      total,
      href: hrefFor({ ...filters, country: code }),
    })),
  ];
}

function languageOptions(filters: Filters, options: Options): FilterMenuOption[] {
  return [
    { value: "", name: "Todos os idiomas", total: null, href: hrefFor({ ...filters, language: null }) },
    ...withSelected(options?.languages ?? [], filters.language).map(({ code, total }) => ({
      value: code,
      name: languageLabels[code],
      total,
      href: hrefFor({ ...filters, language: code }),
    })),
  ];
}

function visibleKinds(current: Filters["kind"], options: Options) {
  return KINDS.filter((kind) => kind !== "nao_processadas" || kind === current || options?.kinds[kind] !== 0);
}

export function OportunidadesFilters({ filters, options }: { filters: Filters; options: Options }) {
  const available = KIND_FILTERS[filters.kind];

  return (
    <Stack gap="md">
      <Tabs
        label="Tipo de oportunidade"
        tabs={visibleKinds(filters.kind, options).map((kind) => ({
          href: hrefFor(filtersForKind(filters, kind)),
          label: kindLabels[kind],
          count: options?.kinds[kind],
          current: kind === filters.kind,
        }))}
      />
      <Box as="section" tone="muted" border="thin" aria-label="Filtros">
        <FilterBar>
          <FilterMenu label="Situação" options={statusOptions(filters, options)} value={filters.status} />
          {available.includes("country") && (
            <FilterMenu
              key="country"
              label="País"
              options={countryOptions(filters, options)}
              value={filters.country ?? ""}
              search={{ label: "Buscar país", placeholder: "Buscar país…", empty: "Nenhum país encontrado." }}
            />
          )}
          {available.includes("language") && (
            <FilterMenu
              key="language"
              label="Idioma"
              options={languageOptions(filters, options)}
              value={filters.language ?? ""}
            />
          )}
          {available.includes("scholarshipOnly") && (
            <CheckLink
              href={hrefFor({ ...filters, scholarshipOnly: !filters.scholarshipOnly })}
              checked={filters.scholarshipOnly}
              label="Só com bolsa"
              count={options?.scholarship}
            />
          )}
          {available.includes("ufscSelectionOnly") && (
            <CheckLink
              href={hrefFor({ ...filters, ufscSelectionOnly: !filters.ufscSelectionOnly })}
              checked={filters.ufscSelectionOnly}
              label="Só seleção da UFSC"
              count={options?.ufscSelection}
            />
          )}
          {available.includes("onlineOnly") && (
            <CheckLink
              href={hrefFor({ ...filters, onlineOnly: !filters.onlineOnly })}
              checked={filters.onlineOnly}
              label="Só online"
              count={options?.online}
            />
          )}
        </FilterBar>
      </Box>
      {filters.kind === "nao_processadas" && <Text>{UNPROCESSED_EXPLANATION}</Text>}
    </Stack>
  );
}
