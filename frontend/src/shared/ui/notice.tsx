import type { ReactNode } from "react";
import { Box } from "./box";
import { Stack } from "./layout";
import { Text } from "./text";

type NoticeProps = {
  tone?: "muted" | "accent" | "caution" | "danger";
  title?: string;
  role?: "alert" | "status";
  children: ReactNode;
};

export function Notice({ tone = "muted", title, role, children }: NoticeProps) {
  return (
    <Box as="aside" tone={tone} padding="sm" border="thin" role={role}>
      <Stack gap="xs">
        {title && (
          <Text as="div" weight="bold" label>
            {title}
          </Text>
        )}
        <div>{children}</div>
      </Stack>
    </Box>
  );
}
