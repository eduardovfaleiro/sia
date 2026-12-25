import type { Metadata } from "next";
import { Suspense } from "react";
import { DeadlineAlertsFallback, DeadlineAlertsIntro, DeadlineAlertsSubscribe } from "@/modules/oportunidades";
import { Container, Stack } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Receba avisos de prazo",
  description: "Assine os prazos das oportunidades internacionais da UFSC no seu calendário.",
};

export default function AvisosPage({ searchParams }: PageProps<"/avisos">) {
  return (
    <Container>
      <Stack gap="xl">
        <DeadlineAlertsIntro />
        <Suspense fallback={<DeadlineAlertsFallback />}>
          <DeadlineAlertsSubscribe searchParams={searchParams} />
        </Suspense>
      </Stack>
    </Container>
  );
}
