import {
  CheckLink,
  ChoiceLinks,
  FilterBar,
  FilterMenu,
  FilterSheet,
  OnlyOn,
  PhoneToolbar,
  RemovableChips,
  Tabs,
  Text,
  TextLink,
  Toolbar,
  type FilterMenuOption,
} from "@/shared/ui";
import { countryName } from "../oportunidades.format";
import { languageLabels, shortKindLabels, statusFilterLabels, UNPROCESSED_EXPLANATION } from "../oportunidades.labels";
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
    { value: "", name: "Todos", total: null, href: hrefFor({ ...filters, country: null }) },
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
    { value: "", name: "Todos", total: null, href: hrefFor({ ...filters, language: null }) },
    ...withSelected(options?.languages ?? [], filters.language).map(({ code, total }) => ({
      value: code,
      name: languageLabels[code],
      total,
      href: hrefFor({ ...filters, language: code }),
    })),
  ];
}

function visibleKinds(current: Filters["kind"], options: Options) {
  return KINDS.filter((kind) => {
    if (kind === current) return true;
    if (kind === "auxilios") return (options?.kinds.auxilios ?? 0) > 0;
    return kind !== "nao_processadas";
  });
}

function totalOf(options: Options) {
  return options ? Object.values(options.kinds).reduce((sum, count) => sum + count, 0) : undefined;
}

type Toggle = { name: "scholarshipOnly" | "ufscSelectionOnly" | "onlineOnly"; label: string; total?: number };

function availableToggles(filters: Filters, options: Options): Toggle[] {
  const toggles: Toggle[] = [
    { name: "scholarshipOnly", label: "Com bolsa", total: options?.scholarship },
    { name: "ufscSelectionOnly", label: "Seleção UFSC", total: options?.ufscSelection },
    { name: "onlineOnly", label: "Só online", total: options?.online },
  ];
  return toggles.filter(({ name }) => KIND_FILTERS[filters.kind].includes(name));
}

function toggleLinks(filters: Filters, options: Options) {
  return availableToggles(filters, options).map(({ name, label, total }) => (
    <CheckLink
      key={name}
      href={hrefFor({ ...filters, [name]: !filters[name] })}
      checked={filters[name]}
      label={label}
      count={total}
    />
  ));
}

function activeChips(filters: Filters): { label: string; href: string }[] {
  const chips = availableToggles(filters, null)
    .filter(({ name }) => filters[name])
    .map(({ name, label }) => ({ label, href: hrefFor({ ...filters, [name]: false }) }));
  if (filters.language)
    chips.unshift({ label: languageLabels[filters.language], href: hrefFor({ ...filters, language: null }) });
  if (filters.country)
    chips.unshift({ label: countryName(filters.country), href: hrefFor({ ...filters, country: null }) });
  if (filters.status !== "em_aberto")
    chips.unshift({ label: "Com encerradas", href: hrefFor({ ...filters, status: "em_aberto" }) });
  return chips;
}

function closeLabel(total: number | null): string {
  if (total === null) return "Ver oportunidades";
  if (total === 0) return "Nada com esses filtros";
  return total === 1 ? "Ver 1 oportunidade" : `Ver ${total} oportunidades`;
}

type OportunidadesFiltersProps = { filters: Filters; options: Options; total: number | null };

export function OportunidadesFilters({ filters, options, total }: OportunidadesFiltersProps) {
  const available = KIND_FILTERS[filters.kind];
  const toggles = toggleLinks(filters, options);
  const chips = activeChips(filters);
  const tabs = visibleKinds(filters.kind, options).map((kind) => ({
    href: hrefFor(filtersForKind(filters, kind)),
    label: shortKindLabels[kind],
    count: kind === "tudo" ? totalOf(options) : options ? (options.kinds[kind] ?? 0) : undefined,
    current: kind === filters.kind,
  }));
  const phoneTabs = tabs.map(({ href, label, current }) => ({ href, label, current }));

  return (
    <>
      <PhoneToolbar>
        <Tabs label="Tipo de oportunidade" tabs={phoneTabs} layout="row" />
        <FilterSheet activeCount={chips.length} closeLabel={closeLabel(total)}>
          <ChoiceLinks label="Situação" options={statusOptions(filters, options)} value={filters.status} />
          {toggles.length > 0 && <FilterBar>{toggles}</FilterBar>}
          {available.includes("country") && (
            <ChoiceLinks label="País" options={countryOptions(filters, options)} value={filters.country ?? ""} />
          )}
          {available.includes("language") && (
            <ChoiceLinks label="Idioma" options={languageOptions(filters, options)} value={filters.language ?? ""} />
          )}
        </FilterSheet>
      </PhoneToolbar>
      {chips.length > 0 && (
        <OnlyOn screen="phone">
          <RemovableChips chips={chips} />
        </OnlyOn>
      )}
      <Toolbar>
        <Tabs label="Tipo de oportunidade" tabs={tabs} />
        <section aria-label="Filtros">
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
            {toggles}
          </FilterBar>
        </section>
      </Toolbar>
      {filters.kind === "nao_processadas" && <Text>{UNPROCESSED_EXPLANATION}</Text>}
      {filters.kind === "auxilios" && (
        <Text size="caption">
          Procurando intercâmbio com bolsa?{" "}
          <TextLink href={hrefFor({ ...filtersForKind(filters, "intercambio"), scholarshipOnly: true })}>
            Veja aqui
          </TextLink>
        </Text>
      )}
    </>
  );
}
