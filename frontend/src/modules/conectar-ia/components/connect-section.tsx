import { Suspense } from "react";
import { ButtonLink, Disclosure, Heading, List, Stack, Text, TextLink } from "@/shared/ui";
import { CHATGPT_HELP_URL, CHATGPT_PLUGINS_URL, chatGptSteps, CLAUDE_HELP_URL } from "../conectar-ia.content";
import { ClaudeInstallButton } from "./claude-install-button";
import { McpUrlBox } from "./mcp-url-box";
import { McpUrlFallback } from "./mcp-url-fallback";

const CLAUDE_LABEL = "Adicionar ao Claude";

export function ConnectSection() {
  return (
    <Stack as="section" gap="md" aria-labelledby="deixar-conectado">
      <Heading level={2} id="deixar-conectado">
        Deixe conectado
      </Heading>
      <Text>
        Conectada, a IA também lê os editais em PDF, as universidades conveniadas e as edições passadas, e monta lembretes
        e e-mails para você.
      </Text>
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
      <Text size="caption">
        O formulário abre preenchido: escolha “No sign-in” e clique em “Add”. Vale também no plano gratuito.{" "}
        <TextLink href={CLAUDE_HELP_URL} external>
          Ajuda oficial
        </TextLink>
      </Text>
      <Disclosure summary="Uso o ChatGPT ou outra IA">
        <Stack gap="md">
          <Text>
            O ChatGPT só aceita conectores próprios em alguns planos pagos. No gratuito, use a mensagem pronta acima.
          </Text>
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
            </TextLink>{" "}
            ·{" "}
            <TextLink href={CHATGPT_HELP_URL} external>
              Ajuda oficial
            </TextLink>
          </Text>
        </Stack>
      </Disclosure>
    </Stack>
  );
}
