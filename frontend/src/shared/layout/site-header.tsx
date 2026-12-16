import Link from "next/link";
import { Band, ButtonLink, Cluster, Container, Text } from "@/shared/ui";

export function SiteHeader() {
  return (
    <Band as="header" tone="accent">
      <Container>
        <Cluster justify="between" gap="md">
          <Link href="/" className="no-underline">
            <Text as="span" size="lead" weight="bold" label>
              SIA
            </Text>
            <Text as="span" size="caption" font="mono">
              {" "}
              · oportunidades internacionais UFSC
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
            </Cluster>
          </nav>
        </Cluster>
      </Container>
    </Band>
  );
}
