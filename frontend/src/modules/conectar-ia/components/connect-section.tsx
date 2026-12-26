import { Suspense } from "react";
import { ButtonLink, Disclosure, Heading, List, Stack, Text, TextLink } from "@/shared/ui";
import { CHATGPT_PLUGINS_URL, chatGptSteps } from "../conectar-ia.content";
import { ClaudeInstallButton } from "./claude-install-button";
import { McpUrlBox } from "./mcp-url-box";
import { McpUrlFallback } from "./mcp-url-fallback";

const CLAUDE_LABEL = "Adicionar ao Claude";

export function ConnectSection() {
  return (
    <Stack as="section" gap="md" aria-labelledby="deixar-conectado">
      <Heading level={2} size="subtitle" id="deixar-conectado">
        Deixe conectado
      </Heading>
      <div>
        <Suspense
          fallback={
            <ButtonLink href="https://claude.ai/customize/connectors" size="lg" external>
              {CLAUDE_LABEL}
            </ButtonLink>
          }
        >
          <ClaudeInstallButton label={CLAUDE_LABEL} />
        </Suspense>
      </div>
      <Text size="caption">Escolha “No sign-in” e clique em “Add”.</Text>
      <Disclosure summary="Uso o ChatGPT ou outra IA">
        <Stack gap="md">
          <Text>Precisa de plano pago.</Text>
          <List ordered>
            {chatGptSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </List>
          <Suspense fallback={<McpUrlFallback />}>
            <McpUrlBox />
          </Suspense>
          <Text size="caption">
            <TextLink href={CHATGPT_PLUGINS_URL} external>
              Abrir plugins do ChatGPT
            </TextLink>
          </Text>
        </Stack>
      </Disclosure>
    </Stack>
  );
}
