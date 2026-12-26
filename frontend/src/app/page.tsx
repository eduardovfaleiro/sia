import { Suspense } from "react";
import { OportunidadesIntro, OportunidadesList, OportunidadesListFallback } from "@/modules/oportunidades";
import { FeedbackStrip } from "@/shared/layout";
import { Container, Stack } from "@/shared/ui";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <OportunidadesIntro />
      <Container page>
        <Suspense fallback={<OportunidadesListFallback />}>
          <Stack gap="xl">
            <OportunidadesList searchParams={searchParams} />
            <FeedbackStrip page="Página inicial" />
          </Stack>
        </Suspense>
      </Container>
    </>
  );
}
