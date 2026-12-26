import { pageForAi } from "@/modules/conectar-ia";
import { describeOportunidades } from "@/modules/oportunidades";
import { readPublicUrl } from "@/shared/public-origin";

export async function GET(): Promise<Response> {
  const siteUrl = await readPublicUrl();
  return new Response(pageForAi(siteUrl, await describeOportunidades(siteUrl)), {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, s-maxage=3600" },
  });
}
