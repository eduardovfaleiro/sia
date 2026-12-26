import { CodeBlock, Stack } from "@/shared/ui";
import { readPublicUrl } from "@/shared/public-origin";
import { firstMessage } from "../conectar-ia.page-for-ai";
import { AskAiButtons } from "./ask-ai-buttons";

export async function QuickStart() {
  const message = firstMessage(await readPublicUrl());

  return (
    <Stack gap="md">
      <CodeBlock breakAt="words" copyLabel="Copiar mensagem">
        {message}
      </CodeBlock>
      <AskAiButtons message={message} />
    </Stack>
  );
}
