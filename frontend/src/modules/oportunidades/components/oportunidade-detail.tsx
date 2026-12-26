import { notFound } from "next/navigation";
import { feedbackHref } from "@/shared/feedback";
import { ButtonLink, Heading, Notice, Stack, Text, TextLink } from "@/shared/ui";
import { fetchOportunidade } from "../oportunidades.api";
import { kindLabels, UNPROCESSED_EXPLANATION } from "../oportunidades.labels";
import { parseOportunidadeId } from "../oportunidades.route-id";
import { loadSafely } from "../oportunidades.safe-load";
import { hrefForKind } from "../oportunidades.search-params";
import { OportunidadeBadges } from "./oportunidade-badges";
import { OportunidadeDocuments } from "./oportunidade-documents";
import {
  ApplicationSection,
  BenefitsSection,
  EditionsSection,
  EligibilitySection,
  FactsSection,
  ScheduleSection,
} from "./oportunidade-sections";
import { Unavailable } from "./unavailable";

export async function OportunidadeDetailView({ params }: { params: Promise<{ id: string }> }) {
  const id = parseOportunidadeId((await params).id);
  if (id === null) notFound();

  const result = await loadSafely(() => fetchOportunidade(id));
  if (!result.ok) {
    return <Unavailable title="Não foi possível carregar esta oportunidade" href={`/oportunidades/${id}`} />;
  }

  const oportunidade = result.data;
  if (!oportunidade) notFound();

  const feedbackUrl = feedbackHref(`${oportunidade.title} (/oportunidades/${id})`);

  return (
    <Stack as="section" gap="xl">
      <Stack gap="md" align="start">
        <TextLink href={hrefForKind(oportunidade.kind)}>← Voltar para {kindLabels[oportunidade.kind]}</TextLink>
        <OportunidadeBadges oportunidade={oportunidade} />
        <Heading level={1} size="title">
          {oportunidade.title}
        </Heading>
        {oportunidade.summary && <Text size="lead">{oportunidade.summary}</Text>}
      </Stack>
      <FactsSection oportunidade={oportunidade} />
      <Notice tone="caution" title="Confira antes de se inscrever">
        <Stack gap="sm" align="start">
          <Text>
            {oportunidade.kind === "nao_processadas"
              ? UNPROCESSED_EXPLANATION
              : "Estes dados foram organizados por IA e podem ter erros. Valem os da publicação oficial."}
          </Text>
          {feedbackUrl && (
            <ButtonLink href={feedbackUrl} tone="secondary" size="sm" external>
              Viu algo errado? Avise
            </ButtonLink>
          )}
        </Stack>
      </Notice>
      <BenefitsSection {...oportunidade} />
      <EligibilitySection {...oportunidade} />
      <ScheduleSection {...oportunidade} />
      <ApplicationSection {...oportunidade} />
      <OportunidadeDocuments oportunidade={oportunidade} />
      <EditionsSection {...oportunidade} />
    </Stack>
  );
}
