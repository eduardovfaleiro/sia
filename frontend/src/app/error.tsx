"use client";

import { Button, Container, Notice, Stack, Text } from "@/shared/ui";

export default function HomeError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Container page reading>
      <Notice tone="danger" title="Algo deu errado" role="alert">
        <Stack gap="sm" align="start">
          <Text>Não foi possível mostrar esta página agora.</Text>
          <Button tone="secondary" size="sm" onClick={() => retry()}>
            Tentar de novo
          </Button>
        </Stack>
      </Notice>
    </Container>
  );
}
