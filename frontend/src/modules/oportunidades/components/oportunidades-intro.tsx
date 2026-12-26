import { Suspense } from "react";
import {
  Band,
  ButtonLink,
  Cluster,
  Container,
  Heading,
  Mascot,
  OnlyOn,
  Scribble,
  SpeechBubble,
  Split,
  Stack,
  Text,
  TextLink,
} from "@/shared/ui";
import { fetchOportunidadesPage } from "../oportunidades.api";
import { countdown } from "../oportunidades.countdown";
import { NO_FILTERS } from "../oportunidades.open";
import { loadSafely } from "../oportunidades.safe-load";
import type { Oportunidade, OportunidadeKindFilter } from "../oportunidades.types";

async function closestDeadline(kind: OportunidadeKindFilter): Promise<Oportunidade | null> {
  const { items } = await fetchOportunidadesPage(1, { ...NO_FILTERS, kind, status: "em_aberto" }, 1);
  return items[0]?.deadline ? items[0] : null;
}

async function NextDeadline() {
  const result = await loadSafely(async () => (await closestDeadline("intercambio")) ?? closestDeadline("tudo"));
  const next = result.ok ? result.data : null;
  if (!next) return <MascotGreeting />;

  return (
    <Stack gap="xs">
      <Text weight="bold">Sia avisa: {countdown(next, new Date()).text.toLowerCase()}!</Text>
      <Text>
        <TextLink href={`/oportunidades/${next.id}`}>{next.title}</TextLink>
      </Text>
    </Stack>
  );
}

function MascotGreeting() {
  return <Text weight="bold">Quero-quero te avisar!</Text>;
}

export function OportunidadesIntro() {
  return (
    <Band as="section" tone="accent">
      <Container>
        <Split align="center">
          <Stack gap="lg">
            <Heading level={1}>
              Tudo de internacional na UFSC, <Scribble>num lugar só</Scribble>
            </Heading>
            <OnlyOn screen="desktop">
              <Cluster gap="md">
                <ButtonLink href="/conectar-agenda" tone="inverse">
                  Receber na agenda
                </ButtonLink>
                <ButtonLink href="/conectar-ia" tone="secondary">
                  Perguntar à IA
                </ButtonLink>
              </Cluster>
            </OnlyOn>
          </Stack>
          <Cluster gap="lg" nowrap>
            <Mascot />
            <SpeechBubble>
              <Suspense fallback={<MascotGreeting />}>
                <NextDeadline />
              </Suspense>
            </SpeechBubble>
          </Cluster>
        </Split>
      </Container>
    </Band>
  );
}
