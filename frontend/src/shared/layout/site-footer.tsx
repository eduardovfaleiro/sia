import { feedbackHref } from "@/shared/feedback";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL } from "@/shared/instagram";
import { Band, Cluster, Container, Text, TextLink, VisuallyHidden } from "@/shared/ui";

export function SiteFooter() {
  const feedbackUrl = feedbackHref("Site em geral");

  return (
    <Band as="footer" tone="inverse" edge="top" compact>
      <Container>
        <Cluster justify="between" gap="md">
          <Text size="caption">
            Projeto independente, sem vínculo oficial com a UFSC. Fontes:{" "}
            <TextLink href="https://oportunidadesinternacionais.ufsc.br/tag/graduacao/" external>
              Oportunidades Internacionais
            </TextLink>{" "}
            e{" "}
            <TextLink href="https://sinter.ufsc.br" external>
              SINTER
            </TextLink>
          </Text>
          <Cluster gap="md">
            <Text size="caption">
              <TextLink href={INSTAGRAM_URL} external>
                <VisuallyHidden>Instagram: </VisuallyHidden>
                {INSTAGRAM_HANDLE}
              </TextLink>
            </Text>
            {feedbackUrl && (
              <Text size="caption">
                <TextLink href={feedbackUrl} external>
                  Achou um erro?
                </TextLink>
              </Text>
            )}
            <Text size="caption">
              <TextLink href="/sobre">Sobre</TextLink>
            </Text>
            <Text size="caption">
              <TextLink href="/privacidade">Privacidade</TextLink>
            </Text>
          </Cluster>
        </Cluster>
      </Container>
    </Band>
  );
}
