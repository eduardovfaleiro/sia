import type { NextRequest } from "next/server";
import { forwardDeadlinesCalendar } from "@/modules/oportunidades";

export function GET(request: NextRequest) {
  return forwardDeadlinesCalendar(request.nextUrl.search);
}
