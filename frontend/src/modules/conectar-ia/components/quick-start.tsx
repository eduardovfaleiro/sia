import { describeOportunidades, loadSafely } from "@/modules/oportunidades";
import { CodeBlock, Stack } from "@/shared/ui";
import { readPublicUrl } from "@/shared/public-origin";
import { firstMessage, pageForAi } from "../conectar-ia.page-for-ai";
import { AskAiButtons } from "./ask-ai-buttons";

export async function QuickStart() {
  const siteUrl = await readPublicUrl();
  const message = firstMessage(siteUrl);
  const oportunidades = await loadSafely(() => describeOportunidades(siteUrl));
  const fullText = oportunidades.ok ? `${message}\n\n${pageForAi(siteUrl, oportunidades.data)}` : message;

  return (
    <Stack gap="md">
      <CodeBlock breakAt="words">{message}</CodeBlock>
      <AskAiButtons message={message} fullText={fullText} />
    </Stack>
  );
}
