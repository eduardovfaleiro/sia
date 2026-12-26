import type { Metadata } from "next";
import { AboutSia, SourcesFlow } from "@/modules/oportunidades";
import { Container, Heading, Stack } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Sobre a Sia",
  description: "De onde a Sia tira as oportunidades internacionais da UFSC, por que foi criada e o que ela não é.",
};

export default function SobrePage() {
  return (
    <>
      <Container page>
        <Stack gap="xl">
          <Heading level={1}>Sobre a Sia</Heading>
          <SourcesFlow />
        </Stack>
      </Container>
      <AboutSia />
    </>
  );
}
