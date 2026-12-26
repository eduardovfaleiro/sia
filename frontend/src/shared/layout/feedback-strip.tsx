import { feedbackHref } from "@/shared/feedback";
import { Box, ButtonLink, Cluster, Text, TextLink } from "@/shared/ui";

export function FeedbackStrip({ page }: { page: string }) {
  const feedbackUrl = feedbackHref(page);
  if (!feedbackUrl) return null;

  return (
    <Box as="aside" tone="muted">
      <Cluster justify="between" gap="md">
        <Text weight="bold">Faltou alguma coisa ou achou um erro?</Text>
        <Cluster gap="sm">
          <div>
            <ButtonLink href={feedbackUrl} external>
              Mandar feedback
            </ButtonLink>
          </div>
          <Text as="span">
            <TextLink href="/sobre">Sobre o SIA</TextLink>
          </Text>
        </Cluster>
      </Cluster>
    </Box>
  );
}
