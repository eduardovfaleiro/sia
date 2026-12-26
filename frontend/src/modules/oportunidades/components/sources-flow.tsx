import { SourceFlow, type FlowExample } from "@/shared/ui";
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

const DESTINATIONS = ["Site", "Sua agenda", "Sua IA"];

const listFormat = new Intl.ListFormat("pt-BR", { type: "conjunction" });

export function SourcesFlow() {
  const sources = readSources.map((source) => source.name);

  return (
    <SourceFlow
      description={`A Sia lê estas fontes: ${listFormat.format(sources)}. Organiza, tira os repetidos e entrega cada oportunidade, com prazo, país e bolsa, no site, na sua agenda e na sua IA.`}
      sources={sources}
      caption="A Sia lê, organiza e tira os repetidos"
      example={EXAMPLE}
      destinations={DESTINATIONS}
    />
  );
}
