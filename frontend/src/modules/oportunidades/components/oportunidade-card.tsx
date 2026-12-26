import { Badge, BoardCard, Cluster, Text } from "@/shared/ui";
import { countdown } from "../oportunidades.countdown";
import { formatCountries, formatDate } from "../oportunidades.format";
import { kindLabels, languageLabels } from "../oportunidades.labels";
import type { Oportunidade } from "../oportunidades.types";

function cardFacts({ status, deadline, countries, languages }: Oportunidade): string {
  return [
    status === "aberta" && deadline && `até ${formatDate(deadline)}`,
    formatCountries(countries),
    languages.map((language) => languageLabels[language]).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function OportunidadeCard({ oportunidade, now }: { oportunidade: Oportunidade; now: Date }) {
  const { id, title, kind, scholarship, ufscSelection } = oportunidade;
  const { text, urgent, muted } = countdown(oportunidade, now);

  return (
    <BoardCard
      href={`/oportunidades/${id}`}
      kicker={kindLabels[kind]}
      status={text}
      urgent={urgent}
      muted={muted}
      title={title}
    >
      <Cluster justify="between" gap="sm">
        <Text size="caption" tone="muted">
          {cardFacts(oportunidade)}
        </Text>
        <Cluster gap="sm">
          {scholarship === "sim" && <Badge tone="positive">Bolsa</Badge>}
          {ufscSelection && <Badge tone="accent">Seleção UFSC</Badge>}
        </Cluster>
      </Cluster>
    </BoardCard>
  );
}
