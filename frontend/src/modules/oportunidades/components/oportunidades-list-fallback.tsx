import { Box, Stack, Text } from "@/shared/ui";

export function OportunidadesListFallback() {
  return (
    <Stack gap="lg" aria-busy="true">
      <Text size="caption" font="mono" label>
        <span role="status">Carregando oportunidades…</span>
      </Text>
      {[0, 1, 2].map((index) => (
        <Box key={index} tone="muted" border="thin" aria-hidden="true">
          <Stack gap="sm">
            <Text tone="muted">&nbsp;</Text>
            <Text tone="muted">&nbsp;</Text>
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}
