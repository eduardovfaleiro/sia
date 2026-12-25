import { Box, FieldList, Heading, Stack, TextLink, type Field } from "@/shared/ui";
import { formatCountries, formatDate } from "../oportunidades.format";
import { languageLabels, scholarshipLabels } from "../oportunidades.labels";
import type { Oportunidade } from "../oportunidades.types";
import { OportunidadeBadges } from "./oportunidade-badges";

function cardFields({ deadline, countries, scholarship, languages }: Oportunidade): Field[] {
  const fields: Field[] = [];

  if (deadline) {
    fields.push({ label: "Prazo", value: <time dateTime={deadline}>{formatDate(deadline)}</time> });
  }
  if (countries.length > 0) {
    fields.push({ label: "Países", value: formatCountries(countries) });
  }
  if (scholarship && scholarship !== "nao_informado") {
    fields.push({ label: "Bolsa", value: scholarshipLabels[scholarship] });
  }
  if (languages.length > 0) {
    fields.push({ label: "Idioma", value: languages.map((language) => languageLabels[language]).join(", ") });
  }

  return fields;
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
