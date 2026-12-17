import type { Tone } from "@/shared/ui";
import type { OportunidadeAudience, OportunidadeScholarship, OportunidadeStatus } from "./oportunidades.types";

export const statusLabels: Record<OportunidadeStatus, string> = {
  aberta: "Aberta",
  encerrada: "Encerrada",
  prazo_nao_informado: "Prazo não informado",
  sem_ficha: "Não analisada",
};

export const statusTones: Record<OportunidadeStatus, Tone> = {
  aberta: "positive",
  encerrada: "neutral",
  prazo_nao_informado: "caution",
  sem_ficha: "surface",
};

export const scholarshipLabels: Record<OportunidadeScholarship, string> = {
  sim: "Sim",
  nao: "Não",
  nao_informado: "Não informado",
};

export const audienceLabels: Record<OportunidadeAudience, string> = {
  graduacao: "Graduação",
  pos_graduacao: "Pós-graduação",
  docentes_pesquisadores: "Docentes e pesquisadores",
  outros: "Outros",
};
