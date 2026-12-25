import type { Field } from "@/shared/ui";
import { formatCountries } from "./oportunidades.format";
import { languageLabels, scholarshipLabels } from "./oportunidades.labels";
import type { Oportunidade } from "./oportunidades.types";

export function factFields({ countries, scholarship, languages }: Oportunidade): Field[] {
  const fields: Field[] = [];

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
