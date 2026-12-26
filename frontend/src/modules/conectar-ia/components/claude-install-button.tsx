import { ButtonLink } from "@/shared/ui";
import { claudeInstallUrl, readMcpPublicUrl } from "../conectar-ia.config";
import { CONNECTOR_NAME } from "../conectar-ia.content";

export async function ClaudeInstallButton({ label }: { label: string }) {
  const url = await readMcpPublicUrl();

  return (
    <ButtonLink href={claudeInstallUrl(CONNECTOR_NAME, url)} size="lg" external>
      {label}
    </ButtonLink>
  );
}
