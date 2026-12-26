import { feedbackHref } from "@/shared/feedback";
import { Box, ButtonLink, Stack, Text, OnlyOn } from "@/shared/ui";

export function FeedbackStrip({ page }: { page: string }) {
  const feedbackUrl = feedbackHref(page);
  if (!feedbackUrl) return null;

  return (
    <OnlyOn screen="phone">
      <Box as="aside" tone="muted">
        <Stack gap="sm">
          <Text weight="bold">Faltou alguma coisa ou achou um erro?</Text>
          <div>
            <ButtonLink href={feedbackUrl} external>
              Mandar feedback
            </ButtonLink>
          </div>
        </Stack>
      </Box>
    </OnlyOn>
  );
}
