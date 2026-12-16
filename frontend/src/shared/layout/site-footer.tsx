import { Band, Container, Stack, Text, TextLink } from "@/shared/ui";

export function SiteFooter() {
  return (
    <Band as="footer" tone="inverse" edge="top">
      <Container>
        <Stack gap="xs">
          <Text size="caption">
            Fonte:{" "}
            <TextLink href="https://oportunidadesinternacionais.ufsc.br/tag/graduacao/" external>
              Oportunidades Internacionais — SINTER/UFSC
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
