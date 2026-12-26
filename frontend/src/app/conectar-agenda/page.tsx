import type { Metadata } from "next";
import { Suspense } from "react";
import {
  CalendarDemo,
  ConnectCalendarFallback,
  ConnectCalendarIntro,
  ConnectCalendarSubscribe,
} from "@/modules/oportunidades";
import { Container, Split, Stack } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Conectar com agenda",
  description: "Receba os prazos das oportunidades internacionais da UFSC no Google Agenda ou no Calendário da Apple.",
};

export default function ConectarAgendaPage({ searchParams }: PageProps<"/conectar-agenda">) {
  return (
    <Container page>
      <Split>
        <Stack gap="lg">
          <ConnectCalendarIntro />
          <Suspense fallback={<ConnectCalendarFallback />}>
            <ConnectCalendarSubscribe searchParams={searchParams} />
          </Suspense>
        </Stack>
        <CalendarDemo />
      </Split>
    </Container>
  );
}
