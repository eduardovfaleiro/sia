import { ButtonLink, Notice, Stack, Text } from "@/shared/ui";

export function Unavailable({ title, href }: { title: string; href: string }) {
  return (
    <Notice tone="danger" title={title} role="alert">
      <Stack gap="sm" align="start">
        <Text>O serviço de dados não respondeu. Tente de novo em instantes.</Text>
        <ButtonLink href={href} tone="secondary" size="sm">
          Tentar de novo
        </ButtonLink>
      </Stack>
    </Notice>
  );
}
