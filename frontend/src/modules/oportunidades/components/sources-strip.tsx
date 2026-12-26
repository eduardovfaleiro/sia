import { Band, Cluster, Container, Text, TextLink } from "@/shared/ui";
import { readSources } from "../oportunidades.sources";

export function SourcesStrip() {
  return (
    <Band compact>
      <Container>
        <Cluster gap="sm" align="baseline">
          <Text size="caption" weight="bold" label>
            O SIA lê por você:
          </Text>
          <Cluster as="ul" gap="sm" align="baseline">
            {readSources.map((source) => (
              <li key={source.name}>
                <Text as="span" size="caption">
                  {source.url ? (
                    <TextLink href={source.url} external>
                      {source.name}
                    </TextLink>
                  ) : (
                    source.name
                  )}
                </Text>
              </li>
            ))}
          </Cluster>
        </Cluster>
      </Container>
    </Band>
  );
}
