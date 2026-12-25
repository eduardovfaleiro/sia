import { ButtonLink, Heading, Stack, Text } from "@/shared/ui";

export function OportunidadeNotFound() {
  return (
    <Stack gap="lg" align="start">
      <Heading level={1} size="title">
        Oportunidade não encontrada
      </Heading>
      <Text>Não existe oportunidade neste endereço. Ela pode ter sido removida da fonte oficial.</Text>
      <ButtonLink href="/">Ver oportunidades</ButtonLink>
    </Stack>
  );
}
