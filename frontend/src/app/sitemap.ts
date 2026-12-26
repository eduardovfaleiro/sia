import type { MetadataRoute } from "next";
import { listOportunidadePaths } from "@/modules/oportunidades";
import { readPublicUrl } from "@/shared/public-origin";

const PAGES = ["/", "/conectar-ia", "/conectar-agenda", "/sobre", "/privacidade"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = await readPublicUrl();
  const oportunidades = await listOportunidadePaths();

  return [
    ...PAGES.map((path) => ({ url: `${siteUrl}${path}` })),
    ...oportunidades.map(({ path, publishedAt }) => ({ url: `${siteUrl}${path}`, lastModified: publishedAt })),
  ];
}
