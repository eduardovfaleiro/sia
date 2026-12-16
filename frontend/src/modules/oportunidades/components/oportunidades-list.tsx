import { unstable_rethrow } from "next/navigation";
import { ButtonLink, Cluster, Notice, Pagination, Stack, Text } from "@/shared/ui";
import { fetchOportunidadesPage } from "../oportunidades.api";
import { PAGE_PARAM, hrefForPage, parsePageParam } from "../oportunidades.pagination";
import type { OportunidadesPage } from "../oportunidades.types";
import { OportunidadeCard } from "./oportunidade-card";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function loadPage(page: number): Promise<OportunidadesPage | null> {
  try {
    return await fetchOportunidadesPage(page);
  } catch (error) {
    unstable_rethrow(error);
    console.error(error);
    return null;
  }
}

function Unavailable({ page }: { page: number }) {
  return (
    <Notice tone="danger" title="Não foi possível carregar as oportunidades" role="alert">
      <Stack gap="sm" align="start">
        <Text>O serviço de dados não respondeu. Tente de novo em instantes.</Text>
        <ButtonLink href={hrefForPage(page)} tone="secondary" size="sm">
          Tentar de novo
        </ButtonLink>
      </Stack>
    </Notice>
  );
}

function OutOfRange({ page, totalPages }: { page: number; totalPages: number }) {
  return (
    <Notice tone="caution" title={`A página ${page} não existe`}>
      <Stack gap="sm" align="start">
        <Text>
          Há {totalPages} {totalPages === 1 ? "página" : "páginas"} de oportunidades.
        </Text>
        <Cluster gap="sm">
          <ButtonLink href={hrefForPage(1)} tone="secondary" size="sm">
            Primeira página
          </ButtonLink>
          <ButtonLink href={hrefForPage(totalPages)} tone="secondary" size="sm">
            Última página
          </ButtonLink>
        </Cluster>
      </Stack>
    </Notice>
  );
}

export async function OportunidadesList({ searchParams }: { searchParams: SearchParams }) {
  const page = parsePageParam((await searchParams)[PAGE_PARAM]);
  const result = await loadPage(page);

  if (!result) return <Unavailable page={page} />;

  if (result.total === 0) {
    return <Notice title="Nenhuma oportunidade encontrada">Ainda não há oportunidades coletadas.</Notice>;
  }

  if (page > result.totalPages) return <OutOfRange page={page} totalPages={result.totalPages} />;

  return (
    <Stack gap="lg">
      <Text size="caption" font="mono" label>
        {result.total} oportunidades · página {result.page} de {result.totalPages}
      </Text>
      <Stack as="ol" gap="lg" aria-label="Oportunidades">
        {result.items.map((oportunidade) => (
          <li key={oportunidade.id}>
            <OportunidadeCard oportunidade={oportunidade} />
          </li>
        ))}
      </Stack>
      <Pagination currentPage={result.page} totalPages={result.totalPages} hrefForPage={hrefForPage} />
    </Stack>
  );
}
