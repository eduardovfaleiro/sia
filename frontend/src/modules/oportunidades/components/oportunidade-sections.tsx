import type { ReactNode } from "react";
import { Box, Cluster, FieldList, Heading, List, Notice, Stack, Text, TextLink, type Field } from "@/shared/ui";
import { factFields } from "../oportunidades.facts";
import { formatDate, formatList } from "../oportunidades.format";
import { googleEventUrl } from "../oportunidades.google-event";
import { originLinks, type OriginLink } from "../oportunidades.sources";
import type { OportunidadeDetail, OportunidadeEdition } from "../oportunidades.types";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap="md">
      <Heading level={2} size="subtitle">
        {title}
      </Heading>
      {children}
    </Stack>
  );
}

function dateFields(opensAt: string | null, deadline: string | null): Field[] {
  const dates = [
    { label: "Abertura", date: opensAt },
    { label: "Prazo", date: deadline },
  ];
  return dates.flatMap(({ label, date }) =>
    date ? [{ label, value: <time dateTime={date}>{formatDate(date)}</time> }] : [],
  );
}

function originFields(origins: OriginLink[]): Field[] {
  if (origins.length === 0) return [];

  const value = (
    <Cluster as="ul" gap="md">
      {origins.map((origin) => (
        <li key={origin.href}>
          <TextLink href={origin.href} external>
            {origin.name}
          </TextLink>
        </li>
      ))}
    </Cluster>
  );
  return [{ label: origins.length > 1 ? "Fontes" : "Fonte", value }];
}

export function FactsSection({ oportunidade }: { oportunidade: OportunidadeDetail }) {
  const { vacancies } = oportunidade;
  const facts = factFields(oportunidade);
  const fields = [
    ...facts,
    ...(vacancies === null ? [] : [{ label: "Vagas", value: String(vacancies) }]),
    ...originFields(originLinks(oportunidade)),
  ];
  if (fields.length === 0) return null;

  return <FieldList fields={fields} />;
}

export function BenefitsSection({ benefits }: OportunidadeDetail) {
  if (benefits.length === 0) return null;

  return (
    <Section title="O que você ganha">
      <List>
        {benefits.map((benefit, index) => (
          <li key={index}>{benefit}</li>
        ))}
      </List>
    </Section>
  );
}

export function EligibilitySection({ eligibility, eligibleCourses }: OportunidadeDetail) {
  if (!eligibility && eligibleCourses.length === 0) return null;

  return (
    <Section title="Quem pode">
      {eligibility && <Text>{eligibility}</Text>}
      {eligibleCourses.length > 0 && (
        <Stack gap="sm">
          <Text weight="bold">Cursos aceitos</Text>
          <List>
            {eligibleCourses.map((course, index) => (
              <li key={index}>{course}</li>
            ))}
          </List>
        </Stack>
      )}
    </Section>
  );
}

export function ScheduleSection(oportunidade: OportunidadeDetail) {
  const { id, status, opensAt, deadline, deadlineEvidence, usualOpenings } = oportunidade;
  const showsEstimate = status === "encerrada" && usualOpenings.length > 0;
  const fields = dateFields(opensAt, deadline);
  if (fields.length === 0 && !deadlineEvidence && !showsEstimate) return null;

  return (
    <Section title="Quando">
      {fields.length > 0 && <FieldList fields={fields} />}
      {status === "aberta" && deadline && (
        <Text>
          Adicionar à agenda:{" "}
          <TextLink href={googleEventUrl({ ...oportunidade, deadline })} external>
            Google
          </TextLink>{" "}
          ou{" "}
          <TextLink href={`/oportunidades/${id}/agenda.ics`} file>
            Apple
          </TextLink>
        </Text>
      )}
      {showsEstimate && (
        <Notice tone="accent" title={`Costuma abrir: ${formatList(usualOpenings)}`}>
          <Text size="caption">Estimativa pelas edições anteriores. A UFSC pode mudar a data ou não abrir.</Text>
        </Notice>
      )}
      {deadlineEvidence && (
        <Box tone="muted" border="thin" padding="sm">
          <figure>
            <figcaption>
              <Text size="caption" weight="bold" label>
                Trecho que comprova o prazo
              </Text>
            </figcaption>
            <blockquote>
              <Text>“{deadlineEvidence}”</Text>
            </blockquote>
          </figure>
        </Box>
      )}
    </Section>
  );
}

export function ApplicationSection({ steps, contact }: OportunidadeDetail) {
  if (steps.length === 0 && !contact) return null;

  return (
    <Section title="Como se inscrever">
      {steps.length > 0 && (
        <List ordered>
          {steps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </List>
      )}
      {contact && <FieldList fields={[{ label: "Contato", value: contact }]} />}
    </Section>
  );
}

function Edition({ edition }: { edition: OportunidadeEdition }) {
  const fields = dateFields(edition.opensAt, edition.deadline);

  return (
    <Box as="li" border="thin" padding="sm">
      <Stack gap="sm">
        <Text>
          <TextLink href={`/oportunidades/${edition.id}`}>{edition.title}</TextLink>
        </Text>
        {fields.length > 0 && <FieldList fields={fields} />}
      </Stack>
    </Box>
  );
}

export function EditionsSection({ previousEditions }: OportunidadeDetail) {
  if (previousEditions.length === 0) return null;

  return (
    <Section title="Edições anteriores">
      <Stack as="ul" gap="md">
        {previousEditions.map((edition) => (
          <Edition key={edition.id} edition={edition} />
        ))}
      </Stack>
    </Section>
  );
}
