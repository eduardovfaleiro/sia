import { feedbackHref } from "@/shared/feedback";
import { Band, ButtonLink, Container, Stack, Text, TextLink } from "@/shared/ui";

export function SiteFooter() {
  const feedbackUrl = feedbackHref("Site em geral");

  return (
    <Band as="footer" tone="inverse" edge="top">
      <Container>
        <Stack gap="sm" align="start">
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
          {feedbackUrl && (
            <ButtonLink href={feedbackUrl} tone="primary" size="sm" external>
              Achou um erro ou tem uma sugestão?
            </ButtonLink>
          )}
        </Stack>
      </Container>
    </Band>
  );
}
