import { Suspense } from "react";
import { OportunidadesIntro, OportunidadesList, OportunidadesListFallback } from "@/modules/oportunidades";
import { Container } from "@/shared/ui";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <OportunidadesIntro />
      <Container page>
        <Suspense fallback={<OportunidadesListFallback />}>
          <OportunidadesList searchParams={searchParams} />
        </Suspense>
      </Container>
    </>
  );
}
