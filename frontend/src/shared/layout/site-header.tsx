import Link from "next/link";
import { feedbackHref } from "@/shared/feedback";
import { Band, Cluster, Container, Mascot, NavLink, NavMenu, type NavMenuItem } from "@/shared/ui";

export function SiteHeader() {
  const feedbackUrl = feedbackHref("Site em geral");

  const menuItems: NavMenuItem[] = [
    ...(feedbackUrl ? [{ label: "Feedback", href: feedbackUrl, external: true }] : []),
    { label: "Sobre", href: "/sobre" },
  ];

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
              <li className="hidden sm:block">
                <NavLink href="/sobre" quiet>
                  Sobre
                </NavLink>
              </li>
              <li className="sm:hidden">
                <NavMenu label="Mais" items={menuItems} />
              </li>
            </Cluster>
          </nav>
        </Cluster>
      </Container>
    </Band>
  );
}
