import { Box, FieldList, Heading, Stack, TextLink, type Field } from "@/shared/ui";
import { factFields } from "../oportunidades.facts";
import { formatDate } from "../oportunidades.format";
import type { Oportunidade } from "../oportunidades.types";
import { OportunidadeBadges } from "./oportunidade-badges";

function cardFields(oportunidade: Oportunidade): Field[] {
  const { deadline } = oportunidade;
  const facts = factFields(oportunidade);
  if (!deadline) return facts;

  return [{ label: "Prazo", value: <time dateTime={deadline}>{formatDate(deadline)}</time> }, ...facts];
}

export function OportunidadeCard({ oportunidade }: { oportunidade: Oportunidade }) {
  const fields = cardFields(oportunidade);

  return (
    <Box as="article" elevated>
      <Stack gap="md">
        <OportunidadeBadges oportunidade={oportunidade} />
        <Heading level={2} size="subtitle">
          <TextLink href={`/oportunidades/${oportunidade.id}`}>{oportunidade.title}</TextLink>
        </Heading>
        {fields.length > 0 && <FieldList fields={fields} />}
      </Stack>
    </Box>
  );
}
