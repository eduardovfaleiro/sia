"use client";

import { useState } from "react";
import { ButtonLink, Cluster, CopyButton, Stack, Text } from "@/shared/ui";
import { aiChats } from "../conectar-ia.content";

export function AskAiButtons({ message, fullText }: { message: string; fullText: string }) {
  const [opened, setOpened] = useState<string | null>(null);

  function copyBeforeOpening(name: string) {
    navigator.clipboard?.writeText(fullText).then(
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
        <CopyButton text={fullText} label="Copiar para outra IA" />
      </Cluster>
      <div role="status">
        <Text size="caption">
          {opened
            ? `Tudo copiado. Se o ${opened} disser que não achou a página, cole na conversa e envie.`
            : "O botão também copia todas as oportunidades. Se a IA disser que não achou a página, é só colar na conversa."}
        </Text>
      </div>
    </Stack>
  );
}
