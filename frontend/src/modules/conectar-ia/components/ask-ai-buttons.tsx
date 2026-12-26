import { ButtonLink, Cluster } from "@/shared/ui";
import { aiChats } from "../conectar-ia.content";

export function AskAiButtons({ message }: { message: string }) {
  return (
    <Cluster gap="md">
      {aiChats.map(({ name, newChatUrl }) => (
        <ButtonLink key={name} href={`${newChatUrl}?q=${encodeURIComponent(message)}`} tone="secondary" external>
          Abrir no {name}
        </ButtonLink>
      ))}
    </Cluster>
  );
}
