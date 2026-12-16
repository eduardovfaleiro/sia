import { CodeBlock, CopyButton, Notice, Stack, Text } from "@/shared/ui";
import { isPubliclyReachable, readMcpPublicUrl } from "../conectar-ia.config";

export async function McpUrlBox() {
  const url = await readMcpPublicUrl();

  return (
    <Stack gap="sm">
      <CodeBlock id="mcp-url">{url}</CodeBlock>
      <div>
        <CopyButton text={url} label="Copiar endereço" />
      </div>
      {!isPubliclyReachable(url) && (
        <Notice tone="caution" title="Endereço de desenvolvimento">
          <Text size="caption">
            Claude e ChatGPT só se conectam a endereços HTTPS públicos, sem porta. Este endereço serve apenas para testes
            locais.
          </Text>
        </Notice>
      )}
    </Stack>
  );
}
