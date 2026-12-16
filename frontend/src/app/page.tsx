import { Suspense } from "react";
import { OportunidadesIntro, OportunidadesList, OportunidadesListFallback } from "@/modules/oportunidades";
import { Container, Stack } from "@/shared/ui";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Container>
      <Stack gap="xl">
        <OportunidadesIntro />
        <Suspense fallback={<OportunidadesListFallback />}>
          <OportunidadesList searchParams={searchParams} />
        </Suspense>
      </Stack>
    </Container>
  );
}
