import { notFound } from "next/navigation";
import { feedbackHref } from "@/shared/feedback";
import { Heading, Stack, Text, TextLink } from "@/shared/ui";
import { fetchOportunidade } from "../oportunidades.api";
import { kindLabels, UNPROCESSED_EXPLANATION, UNPROCESSED_INSTAGRAM_EXPLANATION } from "../oportunidades.labels";
import { parseOportunidadeId } from "../oportunidades.route-id";
import { loadSafely } from "../oportunidades.safe-load";
import { hrefForKind } from "../oportunidades.search-params";
import { isInstagramPost } from "../oportunidades.sources";
import type { OportunidadeKind } from "../oportunidades.types";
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

function reviewWarning(kind: OportunidadeKind, fromInstagram: boolean): string {
  if (kind === "nao_processadas") return fromInstagram ? UNPROCESSED_INSTAGRAM_EXPLANATION : UNPROCESSED_EXPLANATION;
  return `Organizado por IA, pode ter erro. Confira ${fromInstagram ? "no post do Instagram da SINTER" : "na publicação oficial"}.`;
}

export async function OportunidadeDetailView({ params }: { params: Promise<{ id: string }> }) {
  const id = parseOportunidadeId((await params).id);
  if (id === null) notFound();

  const result = await loadSafely(() => fetchOportunidade(id));
  if (!result.ok) {
    return <Unavailable title="Não foi possível carregar esta oportunidade" href={`/oportunidades/${id}`} />;
  }

  const oportunidade = result.data;
  if (!oportunidade) notFound();

  const fromInstagram = isInstagramPost(oportunidade.link);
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
      <Text size="caption">
        {reviewWarning(oportunidade.kind, fromInstagram)}{" "}
        {feedbackUrl && (
          <TextLink href={feedbackUrl} external>
            Viu algo errado? Avise
          </TextLink>
        )}
      </Text>
      <BenefitsSection {...oportunidade} />
      <EligibilitySection {...oportunidade} />
      <ScheduleSection {...oportunidade} />
      <ApplicationSection {...oportunidade} />
      <OportunidadeDocuments oportunidade={oportunidade} />
      <EditionsSection {...oportunidade} />
    </Stack>
  );
}
