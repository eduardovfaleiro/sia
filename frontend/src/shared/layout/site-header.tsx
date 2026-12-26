import Link from "next/link";
import { feedbackHref } from "@/shared/feedback";
import { Band, ButtonLink, Cluster, Container, Text, VisuallyHidden } from "@/shared/ui";
import { SiteLogo } from "./site-logo";

export function SiteHeader() {
  const feedbackUrl = feedbackHref("Site em geral");

  return (
    <Band as="header" tone="accent">
      <Container>
        <Cluster justify="between" gap="md">
          <Link href="/" className="flex items-center gap-3 no-underline">
            <SiteLogo className="size-10 shrink-0" />
            <VisuallyHidden>SIA · </VisuallyHidden>
            <Text as="span" size="caption" font="mono">
              oportunidades internacionais UFSC
            </Text>
          </Link>
          <nav aria-label="Principal">
            <Cluster as="ul" gap="sm">
              <li>
                <ButtonLink href="/" tone="secondary" size="sm">
                  Oportunidades
                </ButtonLink>
              </li>
              <li>
                <ButtonLink href="/conectar-ia" tone="inverse" size="sm">
                  Conectar com IA
                </ButtonLink>
              </li>
              <li>
                <ButtonLink href="/conectar-agenda" tone="inverse" size="sm">
                  Conectar com agenda
                </ButtonLink>
              </li>
              {feedbackUrl && (
                <li>
                  <ButtonLink href={feedbackUrl} tone="secondary" size="sm" external>
                    Dar feedback
                  </ButtonLink>
                </li>
              )}
            </Cluster>
          </nav>
        </Cluster>
      </Container>
    </Band>
  );
}
