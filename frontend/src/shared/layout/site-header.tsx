import Link from "next/link";
import { feedbackHref } from "@/shared/feedback";
import { Band, Cluster, Container, Mascot, NavLink } from "@/shared/ui";

export function SiteHeader() {
  const feedbackUrl = feedbackHref("Site em geral");

  return (
    <Band as="header" tone="accent" compact pinned>
      <Container>
        <Cluster justify="between" gap="sm" nowrap>
          <Link href="/" className="flex items-center gap-2 font-display text-title no-underline">
            <Mascot crop="head" size="logo" />
            SIA
          </Link>
          <nav aria-label="Principal">
            <Cluster as="ul" gap="xs" nowrap>
              <li>
                <NavLink href="/conectar-agenda">Agenda</NavLink>
              </li>
              <li>
                <NavLink href="/conectar-ia">
                  <span>
                    <span className="max-sm:sr-only">Perguntar à </span>IA
                  </span>
                </NavLink>
              </li>
              {feedbackUrl && (
                <li className="hidden sm:block">
                  <NavLink href={feedbackUrl} external>
                    Feedback
                  </NavLink>
                </li>
              )}
              <li>
                <NavLink href="/sobre" quiet>
                  Sobre
                </NavLink>
              </li>
            </Cluster>
          </nav>
        </Cluster>
      </Container>
    </Band>
  );
}
