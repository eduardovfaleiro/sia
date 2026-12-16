import { Badge, Box, Cluster, FieldList, Heading, Stack, Text, TextLink, VisuallyHidden, type Field } from "@/shared/ui";
import { formatCountries, formatDeadline, formatPublishedAt } from "../oportunidades.format";
import { audienceLabels, scholarshipLabels, statusLabels, statusTones } from "../oportunidades.labels";
import type { Oportunidade } from "../oportunidades.types";

function extractedFields(oportunidade: Oportunidade): Field[] {
  if (oportunidade.status === "sem_ficha") return [];

  const fields: Field[] = [
    {
      label: "Prazo",
      value: oportunidade.deadline ? (
        <time dateTime={oportunidade.deadline}>{formatDeadline(oportunidade.deadline)}</time>
      ) : (
        "Não informado"
      ),
    },
    {
      label: "Países",
      value: oportunidade.countries.length > 0 ? formatCountries(oportunidade.countries) : "Não informado",
    },
  ];

  if (oportunidade.scholarship) {
    fields.push({ label: "Bolsa", value: scholarshipLabels[oportunidade.scholarship] });
  }

  if (oportunidade.audience.length > 0) {
    fields.push({ label: "Público", value: oportunidade.audience.map((item) => audienceLabels[item]).join(", ") });
  }

  return fields;
}

export function OportunidadeCard({ oportunidade }: { oportunidade: Oportunidade }) {
  const fields = extractedFields(oportunidade);

  return (
    <Box as="article" elevated>
      <Stack gap="md">
        <Cluster justify="between" align="center" gap="sm">
          <Badge tone={statusTones[oportunidade.status]}>
            <VisuallyHidden>Situação: </VisuallyHidden>
            {statusLabels[oportunidade.status]}
          </Badge>
          <Text as="span" size="caption" font="mono" tone="muted">
            Publicada em <time dateTime={oportunidade.publishedAt}>{formatPublishedAt(oportunidade.publishedAt)}</time>
          </Text>
        </Cluster>
        <Heading level={2} size="subtitle">
          <TextLink href={oportunidade.link} external>
            {oportunidade.title}
          </TextLink>
        </Heading>
        {fields.length > 0 && <FieldList fields={fields} />}
      </Stack>
    </Box>
  );
}
