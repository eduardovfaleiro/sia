import type { NextRequest } from "next/server";
import { instagramStory } from "@/modules/oportunidades";

export async function GET(request: NextRequest) {
  return instagramStory(request.nextUrl.searchParams.get("ids"));
}
