import { connection } from "next/server";

const DEFAULT_MCP_URL = "http://localhost:3334/mcp";

export async function readMcpPublicUrl(): Promise<string> {
  await connection();
  return process.env.MCP_PUBLIC_URL || DEFAULT_MCP_URL;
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
