import { headers } from "next/headers";
import { ButtonLink, CodeBlock, Cluster, CopyButton, Heading, Stack, Tabs, Text } from "@/shared/ui";
import { ALERT_CHOICES, alertChoiceHref, parseAlertChoice, subscriptionLinks } from "../oportunidades.alerts";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function readPublicOrigin() {
  const requestHeaders = await headers();
  return {
    protocol: requestHeaders.get("x-forwarded-proto") ?? "https",
    host: requestHeaders.get("host") ?? "",
  };
}

export function DeadlineAlertsIntro() {
  return (
    <Stack gap="md">
      <Heading level={1}>Receba avisos de prazo</Heading>
      <Text size="lead">
        Assine a agenda uma vez e os prazos das oportunidades abertas aparecem no seu calendário: um aviso uma semana
        antes e outro no último dia.
      </Text>
      <Text>A agenda se atualiza sozinha, mas o Google pode levar cerca de um dia para mostrar novidades.</Text>
    </Stack>
  );
}

export async function DeadlineAlertsSubscribe({ searchParams }: { searchParams: SearchParams }) {
  const choice = parseAlertChoice((await searchParams).receber);
  const { protocol, host } = await readPublicOrigin();
  const links = subscriptionLinks(protocol, host, choice);

  return (
    <Stack gap="xl">
      <Stack as="section" gap="md" aria-labelledby="o-que-receber">
        <Heading level={2} size="subtitle" id="o-que-receber">
          O que receber
        </Heading>
        <Tabs
          label="O que receber"
          tabs={ALERT_CHOICES.map((option) => ({
            href: alertChoiceHref(option),
            label: option.label,
            current: option.id === choice.id,
          }))}
        />
      </Stack>

      <Stack as="section" gap="md" aria-labelledby="assinar">
        <Heading level={2} size="subtitle" id="assinar">
          Assinar
        </Heading>
        <Cluster gap="md">
          <ButtonLink href={links.google} external>
            Adicionar ao Google Agenda
          </ButtonLink>
          <ButtonLink href={links.webcal} tone="secondary">
            Adicionar no iPhone ou Mac
          </ButtonLink>
        </Cluster>
      </Stack>

      <Stack as="section" gap="sm" align="start" aria-labelledby="outro-calendario">
        <Heading level={2} size="subtitle" id="outro-calendario">
          Outlook e outros
        </Heading>
        <Text>Copie o endereço e use a opção de assinar um calendário pela internet.</Text>
        <CodeBlock>{links.address}</CodeBlock>
        <CopyButton text={links.address} label="Copiar endereço" />
      </Stack>
    </Stack>
  );
}

export function DeadlineAlertsFallback() {
  return <Text tone="muted">Carregando opções…</Text>;
}
