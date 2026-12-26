import type { Metadata } from "next";
import { Suspense } from "react";
import { OportunidadeDetailFallback, OportunidadeDetailView, oportunidadeMetadata } from "@/modules/oportunidades";
import { Container } from "@/shared/ui";

export async function generateMetadata({ params }: PageProps<"/oportunidades/[id]">): Promise<Metadata> {
  return oportunidadeMetadata((await params).id);
}

export default function OportunidadePage({ params }: PageProps<"/oportunidades/[id]">) {
  return (
    <Container page reading>
      <Suspense fallback={<OportunidadeDetailFallback />}>
        <OportunidadeDetailView params={params} />
      </Suspense>
    </Container>
  );
}
