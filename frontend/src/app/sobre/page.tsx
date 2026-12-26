import type { Metadata } from "next";
import { AboutSia, SourcesFlow } from "@/modules/oportunidades";
import { Container, Heading, Stack } from "@/shared/ui";

export const metadata: Metadata = {
  title: "Sobre o SIA",
  description: "De onde o SIA tira as oportunidades internacionais da UFSC, por que foi criado e o que ele não é.",
};

export default function SobrePage() {
  return (
    <>
      <Container page>
        <Stack gap="xl">
          <Heading level={1}>Sobre o SIA</Heading>
          <SourcesFlow />
        </Stack>
      </Container>
      <AboutSia />
    </>
  );
}
