import type { NextRequest } from "next/server";
import { forwardOportunidadeCalendar } from "@/modules/oportunidades";

export async function GET(_request: NextRequest, { params }: RouteContext<"/oportunidades/[id]/agenda.ics">) {
  return forwardOportunidadeCalendar((await params).id);
}
