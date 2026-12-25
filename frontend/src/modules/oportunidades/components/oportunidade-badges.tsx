import { Badge, Cluster, VisuallyHidden } from "@/shared/ui";
import { statusLabels, statusTones } from "../oportunidades.labels";
import type { Oportunidade } from "../oportunidades.types";

export function OportunidadeBadges({ oportunidade }: { oportunidade: Oportunidade }) {
  return (
    <Cluster gap="sm">
      <Badge tone={statusTones[oportunidade.status]}>
        <VisuallyHidden>Situação: </VisuallyHidden>
        {statusLabels[oportunidade.status]}
      </Badge>
      {oportunidade.ufscSelection && <Badge tone="accent">Seleção da UFSC</Badge>}
    </Cluster>
  );
}
