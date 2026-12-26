import { Band, Container, Text, TextLink } from "@/shared/ui";

const OFFICIAL_SITE_URL = "https://oportunidadesinternacionais.ufsc.br/";

export function SiteNotice() {
  return (
    <Band tone="muted" compact>
      <Container>
        <Text size="caption">
          Projeto independente. Site oficial:{" "}
          <TextLink href={OFFICIAL_SITE_URL} external>
            SINTER/UFSC
          </TextLink>
        </Text>
      </Container>
    </Band>
  );
}
