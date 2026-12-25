import { llmsText } from "@/modules/conectar-ia";

export async function GET(): Promise<Response> {
  return new Response(await llmsText(), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
