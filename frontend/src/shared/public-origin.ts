import { headers } from "next/headers";

export type PublicOrigin = { protocol: string; host: string };

export async function readPublicOrigin(): Promise<PublicOrigin> {
  const requestHeaders = await headers();
  return {
    protocol: requestHeaders.get("x-forwarded-proto") ?? "https",
    host: requestHeaders.get("host") ?? "",
  };
}

export async function readPublicUrl(): Promise<string> {
  const { protocol, host } = await readPublicOrigin();
  return `${protocol}://${host}`;
}
