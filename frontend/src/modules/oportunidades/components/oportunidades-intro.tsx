import { ButtonLink, Heading, Stack, Text, TextLink } from "@/shared/ui";

export function OportunidadesIntro() {
  return (
    <Stack gap="lg">
      <Heading level={1}>Oportunidades internacionais</Heading>
      <Text size="lead">
        Intercâmbios, bolsas e programas para estudantes de graduação da UFSC, publicados pela SINTER.
      </Text>
      <Stack gap="md" align="start">
        <ButtonLink href="/conectar-ia" size="lg">
          Conectar com IA
        </ButtonLink>
        <Text size="caption" tone="muted">
          Ache a bolsa, salve o prazo e prepare o e-mail de inscrição, tudo numa conversa.
        </Text>
      </Stack>
      <Text>
        <TextLink href="/avisos">Receba avisos de prazo no seu calendário</TextLink>
      </Text>
    </Stack>
  );
}
