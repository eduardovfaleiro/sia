import type { NextRequest } from "next/server";
import { instagramPoster } from "@/modules/oportunidades";

export async function GET(_request: NextRequest, { params }: RouteContext<"/oportunidades/[id]/instagram.jpg">) {
  return instagramPoster((await params).id);
}
