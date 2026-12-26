"use client";

import { useState } from "react";
import { ButtonLink, Cluster, CopyButton, Stack, Text } from "@/shared/ui";
import { aiChats } from "../conectar-ia.content";

export function AskAiButtons({ message }: { message: string }) {
  const [opened, setOpened] = useState<string | null>(null);

  function copyBeforeOpening(name: string) {
    navigator.clipboard?.writeText(message).then(
      () => setOpened(name),
      () => setOpened(null),
    );
  }

  return (
    <Stack gap="sm">
      <Cluster gap="md">
        {aiChats.map(({ name, newChatUrl }) => (
          <ButtonLink
            key={name}
            href={`${newChatUrl}?q=${encodeURIComponent(message)}`}
            tone="secondary"
            external
            onClick={() => copyBeforeOpening(name)}
          >
            Abrir no {name}
          </ButtonLink>
        ))}
        <CopyButton text={message} label="Copiar para outra IA" />
      </Cluster>
      <div role="status">
        {opened && <Text size="caption">Mensagem copiada. Se o {opened} abrir vazio, é só colar.</Text>}
      </div>
    </Stack>
  );
}
