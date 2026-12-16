import { Box, ButtonLink, Heading, Stack, Text, TextLink } from "@/shared/ui";
import type { AiProvider } from "../conectar-ia.content";

export function ProviderGuide({ provider }: { provider: AiProvider }) {
  const headingId = `guia-${provider.id}`;

  return (
    <Box as="section" elevated aria-labelledby={headingId}>
      <Stack gap="md" align="start">
        <Heading level={3} size="title" id={headingId}>
          {provider.name}
        </Heading>
        <Stack as="ol" gap="sm" aria-label={`Passos no ${provider.name}`}>
          {provider.steps.map((step, index) => (
            <li key={step}>
              <Text>
                <Text as="span" font="mono" weight="bold">
                  {index + 1}.
                </Text>{" "}
                {step}
              </Text>
            </li>
          ))}
        </Stack>
        <ButtonLink href={provider.settingsUrl} external>
          {provider.settingsLabel}
        </ButtonLink>
        <Text size="caption" tone="muted">
          {provider.availability}{" "}
          <TextLink href={provider.helpUrl} external>
            Ajuda oficial
          </TextLink>
        </Text>
      </Stack>
    </Box>
  );
}
