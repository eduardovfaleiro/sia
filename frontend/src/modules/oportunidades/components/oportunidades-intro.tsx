import { ButtonLink, Grid, Heading, Stack, Text } from "@/shared/ui";

const CONNECTIONS = [
  {
    href: "/conectar-ia",
    label: "Conectar com IA",
    benefit: "Ache a bolsa, salve o prazo e prepare o e-mail de inscrição, tudo numa conversa.",
  },
  {
    href: "/conectar-agenda",
    label: "Conectar com agenda",
    benefit: "Os prazos entram sozinhos no seu calendário, com aviso uma semana antes.",
  },
];

export function OportunidadesIntro() {
  return (
    <Stack gap="lg">
      <Heading level={1}>Oportunidades internacionais</Heading>
      <Text size="lead">
        Intercâmbios, bolsas e programas para estudantes de graduação da UFSC, publicados pela SINTER.
      </Text>
      <Grid columns={2} gap="lg">
        {CONNECTIONS.map(({ href, label, benefit }) => (
          <Stack key={href} gap="md" align="start">
            <ButtonLink href={href} size="lg">
              {label}
            </ButtonLink>
            <Text size="caption" tone="muted">
              {benefit}
            </Text>
          </Stack>
        ))}
      </Grid>
    </Stack>
  );
}
