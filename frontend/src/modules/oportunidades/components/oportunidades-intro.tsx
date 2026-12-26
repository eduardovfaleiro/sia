import { ButtonLink, Cluster, Heading, Stack, Text } from "@/shared/ui";

const CONNECTIONS = [
  { href: "/conectar-ia", label: "Conectar com IA" },
  { href: "/conectar-agenda", label: "Conectar com agenda" },
];

export function OportunidadesIntro() {
  return (
    <Stack gap="lg">
      <Heading level={1}>Oportunidades internacionais</Heading>
      <Text size="lead">
        Intercâmbios, bolsas e programas para estudantes de graduação da UFSC, publicados pela SINTER.
      </Text>
      <Cluster gap="md">
        {CONNECTIONS.map(({ href, label }) => (
          <ButtonLink key={href} href={href} size="lg">
            {label}
          </ButtonLink>
        ))}
      </Cluster>
    </Stack>
  );
}
