import { connection } from "next/server";
import { mcpPublicUrl } from "@/shared/config";

export async function readMcpPublicUrl(): Promise<string> {
  await connection();
  return mcpPublicUrl();
}

export function isPubliclyReachable(url: string): boolean {
  try {
    const { protocol, hostname, port } = new URL(url);
    const isLocal = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname);
    return protocol === "https:" && !isLocal && port === "";
  } catch {
    return false;
  }
}

export function claudeInstallUrl(connectorName: string, connectorUrl: string): string {
  const url = new URL("https://claude.ai/customize/connectors");
  const query = new URLSearchParams({ modal: "add-custom-connector", connectorName, connectorUrl });
  url.search = query.toString().replaceAll("+", "%20");
  return url.href;
}
