import { Suspense } from "react";
import {
  AboutSia,
  HashScroll,
  OportunidadesIntro,
  OportunidadesList,
  OportunidadesListFallback,
  SourcesStrip,
} from "@/modules/oportunidades";
import { Container } from "@/shared/ui";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <OportunidadesIntro />
      <SourcesStrip />
      <Container page>
        <Suspense fallback={<OportunidadesListFallback />}>
          <OportunidadesList searchParams={searchParams} />
          <HashScroll />
        </Suspense>
      </Container>
      <AboutSia />
    </>
  );
}
