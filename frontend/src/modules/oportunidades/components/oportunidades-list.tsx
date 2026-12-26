import { ButtonLink, Cluster, Grid, Notice, Pagination, Stack, Text, TextLink } from "@/shared/ui";
import { fetchFilterOptions, fetchOportunidadesPage } from "../oportunidades.api";
import { loadSafely } from "../oportunidades.safe-load";
import {
  clearFilters,
  hasActiveFilters,
  hasNarrowingFilters,
  hrefFor,
  parseFilters,
  parsePage,
} from "../oportunidades.search-params";
import type { OportunidadesFilters as Filters } from "../oportunidades.types";
import { OportunidadeCard } from "./oportunidade-card";
import { OportunidadesFilters } from "./oportunidades-filters";
import { Unavailable } from "./unavailable";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function OutOfRange({ page, totalPages, filters }: { page: number; totalPages: number; filters: Filters }) {
  return (
    <Notice tone="caution" title={`A página ${page} não existe`}>
      <Stack gap="sm" align="start">
        <Text>
          Há {totalPages} {totalPages === 1 ? "página" : "páginas"} de oportunidades.
        </Text>
        <Cluster gap="sm">
          <ButtonLink href={hrefFor(filters, 1)} tone="secondary" size="sm">
            Primeira página
          </ButtonLink>
          <ButtonLink href={hrefFor(filters, totalPages)} tone="secondary" size="sm">
            Última página
          </ButtonLink>
        </Cluster>
      </Stack>
    </Notice>
  );
}

function NoResults({ filters }: { filters: Filters }) {
  const onlyOpen = filters.status === "em_aberto";
  const narrowed = hasNarrowingFilters(filters);

  if (!onlyOpen && !narrowed) {
    return <Notice title="Nenhuma oportunidade encontrada">Ainda não há oportunidades desse tipo.</Notice>;
  }

  return (
    <Notice title={onlyOpen ? "Nenhuma oportunidade em aberto aqui" : "Nenhuma oportunidade com esses filtros"}>
      <Stack gap="sm" align="start">
        <Text>
          {onlyOpen
            ? "Você está vendo só as oportunidades em aberto. Veja também as que já encerraram."
            : "Tente desligar ou trocar algum filtro."}
        </Text>
        <Cluster gap="md">
          {onlyOpen && (
            <ButtonLink href={hrefFor({ ...filters, status: "todas" })} tone="secondary" size="sm">
              Ver “Todas”
            </ButtonLink>
          )}
          {narrowed && <TextLink href={hrefFor(clearFilters(filters))}>Limpar filtros</TextLink>}
        </Cluster>
      </Stack>
    </Notice>
  );
}

export async function OportunidadesList({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const page = parsePage(params);
  const filters = parseFilters(params);
  const [result, options] = await Promise.all([
    loadSafely(() => fetchOportunidadesPage(page, filters)),
    loadSafely(() => fetchFilterOptions(filters)),
  ]);

  const panel = (
    <OportunidadesFilters
      filters={filters}
      options={options.ok ? options.data : null}
      total={result.ok ? result.data.total : null}
    />
  );

  if (!result.ok) {
    return (
      <Stack gap="lg">
        {panel}
        <Unavailable title="Não foi possível carregar as oportunidades" href={hrefFor(filters, page)} />
      </Stack>
    );
  }

  const { items, total, totalPages } = result.data;
  const now = new Date();

  if (total === 0) {
    return (
      <Stack gap="lg">
        {panel}
        <NoResults filters={filters} />
      </Stack>
    );
  }

  if (page > totalPages) {
    return (
      <Stack gap="lg">
        {panel}
        <OutOfRange page={page} totalPages={totalPages} filters={filters} />
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      {panel}
      {hasActiveFilters(filters) && (
        <Cluster gap="md">
          <Text size="caption" font="mono" label>
            {total} {total === 1 ? "resultado" : "resultados"}
          </Text>
          <TextLink href={hrefFor(clearFilters(filters))}>Limpar filtros</TextLink>
        </Cluster>
      )}
      <Grid as="ol" columns={3} gap="md" aria-label="Oportunidades">
        {items.map((oportunidade) => (
          <li key={oportunidade.id}>
            <OportunidadeCard oportunidade={oportunidade} now={now} />
          </li>
        ))}
      </Grid>
      <Pagination
        currentPage={result.data.page}
        totalPages={totalPages}
        hrefForPage={(target) => hrefFor(filters, target)}
      />
    </Stack>
  );
}
