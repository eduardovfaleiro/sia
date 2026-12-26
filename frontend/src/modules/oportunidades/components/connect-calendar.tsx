import { readPublicOrigin } from "@/shared/public-origin";
import { Box, ButtonLink, Cluster, Heading, Stack, Tabs, Text } from "@/shared/ui";
import { ALERT_CHOICES, alertChoiceHref, parseAlertChoice, subscriptionLinks } from "../oportunidades.alerts";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function ConnectCalendarIntro() {
  return (
    <Stack gap="md">
      <Heading level={1}>Conectar com agenda</Heading>
      <Text size="lead">
        Conecte uma vez e os prazos entram sozinhos no seu calendário, com um aviso uma semana antes e outro no último
        dia.
      </Text>
    </Stack>
  );
}

export async function ConnectCalendarSubscribe({ searchParams }: { searchParams: SearchParams }) {
  const choice = parseAlertChoice((await searchParams).receber);
  const { protocol, host } = await readPublicOrigin();
  const links = subscriptionLinks(protocol, host, choice);

  return (
    <Box as="section" tone="accent" elevated aria-labelledby="receber-todos">
      <Stack gap="md">
        <Heading level={2} id="receber-todos">
          Receba todos os prazos
        </Heading>
        <Tabs
          label="O que receber"
          tabs={ALERT_CHOICES.map((option) => ({
            href: alertChoiceHref(option),
            label: option.label,
            current: option.id === choice.id,
          }))}
        />
        <Cluster gap="md">
          <ButtonLink href={links.google} tone="secondary" size="lg" external>
            Google Agenda
          </ButtonLink>
          <ButtonLink href={links.webcal} tone="secondary" size="lg" file>
            Apple (iPhone e Mac)
          </ButtonLink>
        </Cluster>
        <Text size="caption">
          {links.googleNeedsComputer
            ? "No Google, conecte esta opção pelo computador: depois os prazos aparecem também no celular."
            : "Se a agenda não aparecer no celular depois de conectar pelo Google, conecte pelo computador."}{" "}
          Novidades podem levar cerca de um dia para chegar.
        </Text>
      </Stack>
    </Box>
  );
}

export function ConnectCalendarFallback() {
  return <Text tone="muted">Carregando opções…</Text>;
}
