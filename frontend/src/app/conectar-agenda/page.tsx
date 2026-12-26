import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ConnectCalendarFallback,
  ConnectCalendarIntro,
  ConnectCalendarSubscribe,
  SingleDeadlines,
} from "@/modules/oportunidades";
import { Container, Stack } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Conectar com agenda",
  description: "Receba os prazos das oportunidades internacionais da UFSC no Google Agenda ou no Calendário da Apple.",
};

export default function ConectarAgendaPage({ searchParams }: PageProps<"/conectar-agenda">) {
  return (
    <Container>
      <Stack gap="xl">
        <ConnectCalendarIntro />
        <Suspense fallback={<ConnectCalendarFallback />}>
          <ConnectCalendarSubscribe searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={null}>
          <SingleDeadlines />
        </Suspense>
      </Stack>
    </Container>
  );
}
