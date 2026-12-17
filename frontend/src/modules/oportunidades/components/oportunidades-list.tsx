import { unstable_rethrow } from "next/navigation";
import { ButtonLink, Cluster, Notice, Pagination, Stack, Text, TextLink } from "@/shared/ui";
import { fetchFilterOptions, fetchOportunidadesPage } from "../oportunidades.api";
import { DEFAULT_FILTERS, hasActiveFilters, hrefFor, parseFilters, parsePage } from "../oportunidades.search-params";
import type { OportunidadesFilters as Filters, OportunidadesFilterOptions, OportunidadesPage } from "../oportunidades.types";
import { OportunidadeCard } from "./oportunidade-card";
import { OportunidadesFilters } from "./oportunidades-filters";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function loadSafely<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
}

function Unavailable({ href }: { href: string }) {
  return (
    <Notice tone="danger" title="Não foi possível carregar as oportunidades" role="alert">
      <Stack gap="sm" align="start">
        <Text>O serviço de dados não respondeu. Tente de novo em instantes.</Text>
        <ButtonLink href={href} tone="secondary" size="sm">
          Tentar de novo
        </ButtonLink>
      </Stack>
    </Notice>
  );
}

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

function NoResults({ filters, options }: { filters: Filters; options: OportunidadesFilterOptions | null }) {
  if (options?.statuses.todas === 0 && !filters.country && !filters.scholarshipOnly) {
    return <Notice title="Nenhuma oportunidade encontrada">Ainda não há oportunidades coletadas.</Notice>;
  }

  return (
    <Notice title="Nenhuma oportunidade com esses filtros">
      <Stack gap="sm" align="start">
        <Text>Tente outro país, desligue a bolsa ou escolha a situação “Todas”.</Text>
        <ButtonLink href={hrefFor(DEFAULT_FILTERS)} tone="secondary" size="sm">
          Limpar filtros
        </ButtonLink>
      </Stack>
    </Notice>
  );
}

export async function OportunidadesList({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const page = parsePage(params);
  const filters = parseFilters(params);
  const [result, options] = await Promise.all([
    loadSafely<OportunidadesPage>(() => fetchOportunidadesPage(page, filters)),
    loadSafely<OportunidadesFilterOptions>(() => fetchFilterOptions(filters)),
  ]);

  const panel = <OportunidadesFilters filters={filters} options={options} />;

  if (!result) {
    return (
      <Stack gap="lg">
        {panel}
        <Unavailable href={hrefFor(filters, page)} />
      </Stack>
    );
  }

  if (result.total === 0) {
    return (
      <Stack gap="lg">
        {panel}
        <NoResults filters={filters} options={options} />
      </Stack>
    );
  }

  if (page > result.totalPages) {
    return (
      <Stack gap="lg">
        {panel}
        <OutOfRange page={page} totalPages={result.totalPages} filters={filters} />
      </Stack>
    );
  }

  return (
    <Stack gap="lg">
      {panel}
      <Cluster justify="between" gap="sm">
        <Text size="caption" font="mono" label>
          {result.total} {result.total === 1 ? "oportunidade" : "oportunidades"} · página {result.page} de{" "}
          {result.totalPages}
        </Text>
        {hasActiveFilters(filters) && <TextLink href={hrefFor(DEFAULT_FILTERS)}>Limpar filtros</TextLink>}
      </Cluster>
      <Stack as="ol" gap="lg" aria-label="Oportunidades">
        {result.items.map((oportunidade) => (
          <li key={oportunidade.id}>
            <OportunidadeCard oportunidade={oportunidade} />
          </li>
        ))}
      </Stack>
      <Pagination
        currentPage={result.page}
        totalPages={result.totalPages}
        hrefForPage={(target) => hrefFor(filters, target)}
      />
    </Stack>
  );
}
