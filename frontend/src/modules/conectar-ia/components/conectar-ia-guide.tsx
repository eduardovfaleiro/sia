import { Suspense } from "react";
import { Box, CodeBlock, Heading, Split, Stack } from "@/shared/ui";
import { ChatDemo } from "./chat-demo";
import { ConnectSection } from "./connect-section";
import { QuickStart } from "./quick-start";

export function ConectarIaGuide() {
  return (
    <Split>
      <Stack gap="lg">
        <Heading level={1}>Pergunte à IA</Heading>
        <Box as="section" tone="accent" elevated aria-labelledby="comece-agora">
          <Stack gap="md">
            <Heading level={2} size="subtitle" id="comece-agora">
              Mande esta mensagem
            </Heading>
            <Suspense fallback={<CodeBlock>Carregando mensagem…</CodeBlock>}>
              <QuickStart />
            </Suspense>
          </Stack>
        </Box>
        <ConnectSection />
      </Stack>
      <ChatDemo />
    </Split>
  );
}
