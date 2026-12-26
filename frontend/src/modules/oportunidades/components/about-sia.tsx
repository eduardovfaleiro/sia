import { Band, Container, Grid, Heading, Stack, Text, TextLink } from "@/shared/ui";

const OFFICIAL_SITE_URL = "https://oportunidadesinternacionais.ufsc.br/";

export function AboutSia() {
  return (
    <Band edge="top">
      <Container>
        <Stack as="section" aria-labelledby="sobre-titulo">
          <Grid columns="thirds" gap="lg">
            <Stack gap="sm">
              <Heading level={2} size="subtitle" id="sobre-titulo">
                O que é a Sia
              </Heading>
              <Text>
                A Sia reúne as oportunidades internacionais para a graduação da UFSC e mostra o que está aberto, com
                prazo, país e bolsa.
              </Text>
            </Stack>
            <Stack gap="sm">
              <Heading level={2} size="subtitle">
                Por que foi criada
              </Heading>
              <Text>
                A SINTER já divulga as oportunidades no{" "}
                <TextLink href={OFFICIAL_SITE_URL} external>
                  site oficial
                </TextLink>
                , mas cada uma é um post separado, com os detalhes no texto ou num PDF. Falta um jeito fácil de filtrar
                por país ou bolsa e de levar os prazos para a <TextLink href="/conectar-agenda">sua agenda</TextLink> ou
                para a <TextLink href="/conectar-ia">sua IA</TextLink>. A Sia faz essa parte.
              </Text>
            </Stack>
            <Stack gap="sm">
              <Heading level={2} size="subtitle">
                O que ela não é
              </Heading>
              <Text>
                A Sia não substitui o site oficial. Antes de se inscrever, confira a publicação original, com link em
                cada oportunidade.
              </Text>
            </Stack>
          </Grid>
        </Stack>
      </Container>
    </Band>
  );
}
