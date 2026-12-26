import { readPublicOrigin } from "@/shared/public-origin";
import { Box, ButtonLink, Cluster, Heading, Stack, Tabs, Text } from "@/shared/ui";
import { ALERT_CHOICES, alertChoiceHref, parseAlertChoice, subscriptionLinks } from "../oportunidades.alerts";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function ConnectCalendarIntro() {
  return (
    <Stack gap="md">
      <Heading level={1}>Receba na agenda</Heading>
      <Text size="lead">Conecte uma vez. Os prazos novos entram sozinhos.</Text>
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
        <Heading level={2} size="subtitle" id="receber-todos">
          O que você quer receber?
        </Heading>
        <Tabs
          label="O que você quer receber"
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
        <Text size="caption">Novidades podem levar cerca de um dia para chegar.</Text>
      </Stack>
    </Box>
  );
}

export function ConnectCalendarFallback() {
  return <Text tone="muted">Carregando opções…</Text>;
}
