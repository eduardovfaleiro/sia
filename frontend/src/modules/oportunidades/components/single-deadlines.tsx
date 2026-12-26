import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { Box, ButtonLink, Cluster, Heading, Stack, Text, TextLink, VisuallyHidden } from "@/shared/ui";
import { formatDate } from "../oportunidades.format";
import { googleEventUrl } from "../oportunidades.google-event";
import { fetchOpenDetails } from "../oportunidades.open";
import { loadSafely } from "../oportunidades.safe-load";

type Deadline = { id: number; title: string; link: string; deadline: string };

async function readOpenDeadlines(): Promise<Deadline[]> {
  "use cache";
  cacheLife("hours");

  return (await fetchOpenDetails())
    .flatMap(({ id, title, link, deadline, status }) =>
      status === "aberta" && deadline ? [{ id, title, link, deadline }] : [],
    )
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline));
}

function DeadlineItem({ item }: { item: Deadline }) {
  const { id, title, deadline } = item;

  return (
    <Box as="li" border="thin">
      <Stack gap="sm">
        <Text weight="bold">
          <TextLink href={`/oportunidades/${id}`}>{title}</TextLink>
        </Text>
        <Text size="caption">
          Último dia: <time dateTime={deadline}>{formatDate(deadline)}</time>
        </Text>
        <Cluster gap="sm">
          <ButtonLink href={googleEventUrl(item)} tone="secondary" size="sm" external>
            Google<VisuallyHidden> Agenda: {title}</VisuallyHidden>
          </ButtonLink>
          <ButtonLink href={`/oportunidades/${id}/agenda.ics`} tone="secondary" size="sm" file>
            Apple<VisuallyHidden>: {title}</VisuallyHidden>
          </ButtonLink>
        </Cluster>
      </Stack>
    </Box>
  );
}

export async function SingleDeadlines() {
  await connection();
  const result = await loadSafely(readOpenDeadlines);
  if (!result.ok || result.data.length === 0) return null;

  return (
    <Stack as="section" gap="md" aria-labelledby="um-prazo">
      <Heading level={2} id="um-prazo">
        Ou salve um prazo só
      </Heading>
      <Stack as="ul" gap="md">
        {result.data.map((item) => (
          <DeadlineItem key={item.id} item={item} />
        ))}
      </Stack>
    </Stack>
  );
}
