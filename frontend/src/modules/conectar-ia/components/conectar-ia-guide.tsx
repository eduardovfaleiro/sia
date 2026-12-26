import { Suspense } from "react";
import { Box, CodeBlock, Heading, Stack, Text } from "@/shared/ui";
import { ChatDemo } from "./chat-demo";
import { ConnectSection } from "./connect-section";
import { QuickStart } from "./quick-start";

export function ConectarIaGuide() {
  return (
    <Stack gap="xl">
      <Stack gap="md">
        <Heading level={1}>Conectar com IA</Heading>
        <Text size="lead">
          Ache a bolsa, salve o prazo e prepare o e-mail de inscrição, tudo numa conversa com a IA que você já usa.
        </Text>
      </Stack>

      <Stack as="section" gap="md" aria-labelledby="na-pratica">
        <Heading level={2} id="na-pratica">
          Veja na prática
        </Heading>
        <ChatDemo />
      </Stack>

      <Box as="section" tone="accent" elevated aria-labelledby="comece-agora">
        <Stack gap="md">
          <Heading level={2} id="comece-agora">
            Comece agora, sem instalar nada
          </Heading>
          <Suspense fallback={<CodeBlock>Carregando mensagem…</CodeBlock>}>
            <QuickStart />
          </Suspense>
        </Stack>
      </Box>

      <ConnectSection />
    </Stack>
  );
}
