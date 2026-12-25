import { Band, Container, Stack, Text, TextLink } from "@/shared/ui";

export function SiteFooter() {
  return (
    <Band as="footer" tone="inverse" edge="top">
      <Container>
        <Stack gap="xs">
          <Text size="caption">
            Fontes:{" "}
            <TextLink href="https://oportunidadesinternacionais.ufsc.br/tag/graduacao/" external>
              Oportunidades Internacionais — SINTER/UFSC
            </TextLink>{" "}
            e{" "}
            <TextLink href="https://sinter.ufsc.br" external>
              site da SINTER
            </TextLink>
          </Text>
          <Text size="caption">
            Projeto independente, sem vínculo oficial com a UFSC. Confira sempre a publicação original.
          </Text>
        </Stack>
      </Container>
    </Band>
  );
}
