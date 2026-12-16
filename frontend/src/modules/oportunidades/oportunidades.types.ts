export type OportunidadeStatus = "aberta" | "encerrada" | "prazo_nao_informado" | "sem_ficha";

export type OportunidadeScholarship = "sim" | "nao" | "nao_informado";

export type OportunidadeAudience = "graduacao" | "pos_graduacao" | "docentes_pesquisadores" | "outros";

export type Oportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: string;
  contentHtml: string;
  deadline: string | null;
  status: OportunidadeStatus;
  countries: string[];
  scholarship: OportunidadeScholarship | null;
  audience: OportunidadeAudience[];
};

export type OportunidadesPage = {
  items: Oportunidade[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
