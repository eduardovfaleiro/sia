import { Suspense } from "react";
import { Box, Grid, Heading, Notice, Stack, Text } from "@/shared/ui";
import { aiProviders } from "../conectar-ia.content";
import { ChatDemo } from "./chat-demo";
import { McpUrlBox } from "./mcp-url-box";
import { McpUrlFallback } from "./mcp-url-fallback";
import { ProviderGuide } from "./provider-guide";

export function ConectarIaGuide() {
  return (
    <Stack gap="xl">
      <Stack gap="md">
        <Heading level={1}>Conectar com IA</Heading>
        <Text size="lead">
          Conecte o Claude ou o ChatGPT às oportunidades internacionais da UFSC e pergunte em português, do seu jeito.
        </Text>
        <Text>A IA passa a ler as oportunidades, o texto dos editais e as universidades conveniadas com a UFSC.</Text>
      </Stack>

      <Stack as="section" gap="md" aria-labelledby="na-pratica">
        <Heading level={2} id="na-pratica">
          Veja na prática
        </Heading>
        <ChatDemo />
      </Stack>

      <Box as="section" tone="accent" elevated aria-labelledby="endereco-servidor">
        <Stack gap="sm">
          <Heading level={2} size="subtitle" id="endereco-servidor">
            Endereço do servidor
          </Heading>
          <Text>Use no ChatGPT, ou no Claude se preferir preencher à mão.</Text>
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

      <Notice title="Antes de confiar na resposta">
        <Text size="caption">
          Os dados vêm dos sites da SINTER/UFSC. Prazo, países, bolsa e público foram
          extraídos por IA e podem estar errados. A fonte é sempre o link da UFSC: peça à IA para citá-lo e confira.
        </Text>
      </Notice>
    </Stack>
  );
}
