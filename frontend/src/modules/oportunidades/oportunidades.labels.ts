import type { Tone } from "@/shared/ui";
import type {
  OportunidadeKind,
  OportunidadeKindFilter,
  OportunidadeLanguage,
  OportunidadeScholarship,
  OportunidadeStatus,
  OportunidadeStatusFilter,
} from "./oportunidades.types";

export const kindLabels: Record<OportunidadeKind, string> = {
  intercambio: "Intercâmbio",
  cursos_descontos: "Cursos e descontos",
  eventos_premios: "Eventos e prêmios",
  auxilios: "Auxílios",
  nao_processadas: "Não processadas",
};

export const kindFilterLabels: Record<OportunidadeKindFilter, string> = { tudo: "Tudo", ...kindLabels };

export const shortKindLabels: Record<OportunidadeKindFilter, string> = {
  ...kindFilterLabels,
  cursos_descontos: "Cursos",
  eventos_premios: "Eventos",
};

export const UNPROCESSED_EXPLANATION =
  "Publicações recentes que ainda não foram organizadas. Confira os detalhes no site oficial.";

export const UNPROCESSED_INSTAGRAM_EXPLANATION =
  "Publicações recentes que ainda não foram organizadas. Confira os detalhes no post do Instagram da SINTER.";

export const languageLabels: Record<OportunidadeLanguage, string> = {
  ingles: "Inglês",
  espanhol: "Espanhol",
  frances: "Francês",
  alemao: "Alemão",
  italiano: "Italiano",
  mandarim: "Mandarim",
  portugues: "Português",
  outro: "Outro",
};

export const statusLabels: Record<OportunidadeStatus, string> = {
  aberta: "Aberta",
  encerrada: "Encerrada",
  prazo_nao_informado: "Prazo não informado",
  sem_ficha: "Não processada",
};

export const statusTones: Record<OportunidadeStatus, Tone> = {
  aberta: "positive",
  encerrada: "neutral",
  prazo_nao_informado: "caution",
  sem_ficha: "surface",
};

export const scholarshipLabels: Record<Exclude<OportunidadeScholarship, "nao_informado">, string> = {
  sim: "Sim",
  nao: "Não",
};

export const statusFilterLabels: Record<OportunidadeStatusFilter, string> = {
  em_aberto: "Em aberto",
  todas: "Todas",
};
