import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/shared/instagram";
import { Cluster, SourceFlow, Stack, Text, TextLink, type FlowExample, type FlowNode } from "@/shared/ui";
import { readSources } from "../oportunidades.sources";

const EXAMPLE: FlowExample = {
  kicker: "Exemplo",
  status: "Aberta",
  title: "Intercâmbio de exemplo",
  fields: [
    { label: "Prazo", value: "até 30/06" },
    { label: "País", value: "País Exemplo" },
    { label: "Bolsa", value: "Com bolsa" },
  ],
};

const DESTINATIONS: FlowNode[] = [
  { name: "Site", address: null },
  { name: "Sua agenda", address: null },
  { name: "Sua IA", address: null },
  { name: "Instagram", address: INSTAGRAM_HANDLE },
];

const listFormat = new Intl.ListFormat("pt-BR", { type: "conjunction" });

export function SourcesFlow() {
  const names = readSources.map((source) => source.name);

  return (
    <Stack gap="lg">
      <SourceFlow
        description={`A Sia lê estas fontes: ${listFormat.format(names)}. Organiza, tira os repetidos e entrega cada oportunidade, com prazo, país e bolsa, no site, na sua agenda, na sua IA e no Instagram ${INSTAGRAM_HANDLE}.`}
        sources={readSources}
        caption="A Sia lê, organiza e tira os repetidos"
        example={EXAMPLE}
        destinations={DESTINATIONS}
      />
      <Stack gap="sm">
        <Cluster gap="sm" align="baseline">
          <Text as="span">Fontes:</Text>
          {readSources.map(
            ({ name, address, url }) =>
              url && (
                <Text as="span" key={name}>
                  <TextLink href={url} external>
                    {address}
                  </TextLink>
                </Text>
              ),
          )}
        </Cluster>
        <Text>
          Siga{" "}
          <TextLink href={INSTAGRAM_URL} external>
            {INSTAGRAM_HANDLE}
          </TextLink>{" "}
          no Instagram: a Sia posta as oportunidades novas e avisa nos stories quando o prazo está acabando.
        </Text>
      </Stack>
    </Stack>
  );
}
