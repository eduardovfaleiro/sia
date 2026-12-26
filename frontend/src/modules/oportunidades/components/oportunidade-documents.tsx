import { ButtonLink, Cluster, Stack, Text } from "@/shared/ui";
import { safeHttpUrl } from "../oportunidades.format";
import { isInstagramPost } from "../oportunidades.sources";
import type { OportunidadeDetail, OportunidadeSource } from "../oportunidades.types";

type DocumentLink = { href: string; label: string; textAvailable: boolean };

const documentLabels: Record<Exclude<OportunidadeSource["kind"], "publicacao">, string> = {
  edital: "Abrir edital",
  retificacao: "Abrir retificação",
};

function documentLabel({ title }: OportunidadeSource, kind: keyof typeof documentLabels, isOneOfMany: boolean) {
  if (kind === "edital" && /formul[aá]rio|anexo|modelo/i.test(title)) return `Abrir documento: ${title}`;
  return isOneOfMany ? `${documentLabels[kind]}: ${title}` : documentLabels[kind];
}

function documentLinks({ sources, link }: OportunidadeDetail): DocumentLink[] {
  const documents = (["edital", "retificacao"] as const).flatMap((kind) => {
    const ofKind = sources.filter((source) => source.kind === kind);
    return ofKind.flatMap((source) => {
      const href = safeHttpUrl(source.url);
      const label = documentLabel(source, kind, ofKind.length > 1);
      return href ? [{ href, label, textAvailable: source.textAvailable }] : [];
    });
  });

  const publicationHref = safeHttpUrl(link);
  if (!publicationHref) return documents;

  const textAvailable = sources.find((source) => source.kind === "publicacao")?.textAvailable ?? true;
  const label = isInstagramPost(publicationHref) ? "Ver o post no Instagram da SINTER" : "Ver publicação original";
  return [...documents, { href: publicationHref, label, textAvailable }];
}

export function OportunidadeDocuments({ oportunidade }: { oportunidade: OportunidadeDetail }) {
  const isClosed = oportunidade.status === "encerrada";
  const applyHref = isClosed ? null : safeHttpUrl(oportunidade.applyUrl);
  const documents = documentLinks(oportunidade);
  if (!applyHref && documents.length === 0) return null;

  return (
    <Cluster gap="md" align="start">
      {applyHref && (
        <ButtonLink href={applyHref} external>
          Inscrever-se
        </ButtonLink>
      )}
      {documents.map((document) => (
        <Stack key={`${document.label}-${document.href}`} gap="sm" align="start">
          <ButtonLink href={document.href} external tone="secondary">
            {document.label}
          </ButtonLink>
          {!document.textAvailable && (
            <Text size="caption" tone="muted">
              O texto deste documento não pôde ser lido aqui.
            </Text>
          )}
        </Stack>
      ))}
    </Cluster>
  );
}
