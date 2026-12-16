import { Suspense } from "react";
import { Box, CodeBlock, CopyButton, Grid, Heading, Notice, Stack, Text } from "@/shared/ui";
import { aiProviders, suggestedQuestion } from "../conectar-ia.content";
import { McpUrlBox } from "./mcp-url-box";
import { McpUrlFallback } from "./mcp-url-fallback";
import { ProviderGuide } from "./provider-guide";

export function ConectarIaGuide() {
  return (
    <Stack gap="xl">
      <Stack gap="md">
        <Heading level={1}>Conectar com IA</Heading>
        <Text size="lead">
          Conecte o Claude ou o ChatGPT às oportunidades da SINTER e pergunte em português, do seu jeito. A IA consulta
          os dados atualizados a cada pergunta.
        </Text>
      </Stack>

      <Box as="section" tone="accent" elevated aria-labelledby="endereco-servidor">
        <Stack gap="sm">
          <Heading level={2} size="subtitle" id="endereco-servidor">
            Endereço do servidor
          </Heading>
          <Text>Você vai colar este endereço no Claude ou no ChatGPT.</Text>
          <Suspense fallback={<McpUrlFallback />}>
            <McpUrlBox />
          </Suspense>
        </Stack>
      </Box>

      <Stack as="section" gap="md" aria-labelledby="passo-a-passo">
        <Heading level={2} id="passo-a-passo">
          Passo a passo
        </Heading>
        <Grid columns={2} gap="lg">
          {aiProviders.map((provider) => (
            <ProviderGuide key={provider.id} provider={provider} />
          ))}
        </Grid>
      </Stack>

      <Stack as="section" gap="md" aria-labelledby="primeira-pergunta">
        <Heading level={2} id="primeira-pergunta">
          Primeira pergunta
        </Heading>
        <Text>Depois de conectar, experimente:</Text>
        <CodeBlock id="pergunta-sugerida">{suggestedQuestion}</CodeBlock>
        <div>
          <CopyButton text={suggestedQuestion} label="Copiar pergunta" />
        </div>
      </Stack>

      <Notice title="Antes de confiar na resposta">
        <Text size="caption">
          Os dados vêm do site de Oportunidades Internacionais da SINTER/UFSC. Prazo, países, bolsa e público foram
          extraídos por IA e podem estar errados. A fonte é sempre o link da UFSC: peça à IA para citá-lo e confira.
        </Text>
      </Notice>
    </Stack>
  );
}
