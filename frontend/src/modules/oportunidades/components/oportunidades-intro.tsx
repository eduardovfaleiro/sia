import { ButtonLink, Heading, Notice, Stack, Text } from "@/shared/ui";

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
          Pergunte sobre estas oportunidades direto no Claude ou no ChatGPT.
        </Text>
      </Stack>
      <Notice title="Campos extraídos por IA">
        <Text size="caption">
          Situação, prazo, países, bolsa e público foram extraídos por IA e podem conter erros. A fonte é sempre a
          publicação da UFSC: clique no título para conferir.
        </Text>
      </Notice>
    </Stack>
  );
}
