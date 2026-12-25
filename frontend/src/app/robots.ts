import type { MetadataRoute } from "next";
import { readPublicUrl } from "@/shared/public-origin";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${await readPublicUrl()}/sitemap.xml`,
  };
}
