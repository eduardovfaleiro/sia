export type OportunidadeKind = 'intercambio' | 'cursos_descontos' | 'eventos_premios' | 'nao_processadas';

export type OportunidadeLanguage =
  | 'ingles'
  | 'espanhol'
  | 'frances'
  | 'alemao'
  | 'italiano'
  | 'mandarim'
  | 'portugues'
  | 'outro';

export type OportunidadeStatus = 'aberta' | 'encerrada' | 'prazo_nao_informado' | 'sem_ficha';

export type OportunidadeScholarship = 'sim' | 'nao' | 'nao_informado';

export type OportunidadeAudience = 'graduacao' | 'pos_graduacao' | 'docentes_pesquisadores' | 'outros';

export type Oportunidade = {
  id: number;
  title: string;
  kind: OportunidadeKind;
  summary: string | null;
  publishedAt: string;
  opensAt: string | null;
  deadline: string | null;
  status: OportunidadeStatus;
  countries: string[];
  scholarship: OportunidadeScholarship | null;
  audience: OportunidadeAudience[];
  ufscSelection: boolean;
  languages: OportunidadeLanguage[];
  online: boolean;
};

export type OportunidadeSource = {
  kind: 'publicacao' | 'edital' | 'retificacao';
  title: string;
  url: string;
  textAvailable: boolean;
};

export type OportunidadeEdition = {
  id: number;
  title: string;
  opensAt: string | null;
  deadline: string | null;
};

export type OportunidadeDetail = Oportunidade & {
  link: string;
  benefits: string[];
  eligibility: string | null;
  eligibleCourses: string[];
  steps: string[];
  vacancies: number | null;
  contact: string | null;
  applyUrl: string | null;
  deadlineEvidence: string | null;
  sources: OportunidadeSource[];
  previousEditions: OportunidadeEdition[];
  usualOpenings: string[];
};

export type OportunidadesPage = {
  items: Oportunidade[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type OportunidadeStatusFilter = 'em_aberto' | 'todas';

export type OportunidadesFilters = {
  kind: OportunidadeKind;
  status: OportunidadeStatusFilter;
  country: string | null;
  scholarshipOnly: boolean;
  ufscSelectionOnly: boolean;
  language: OportunidadeLanguage | null;
  onlineOnly: boolean;
};

export type CalendarFilters = Omit<OportunidadesFilters, 'kind' | 'status'> & { kind: OportunidadeKind | null };

export type CountryCount = { code: string; total: number };

export type LanguageCount = { code: OportunidadeLanguage; total: number };

export type OportunidadesFilterOptions = {
  kinds: Record<OportunidadeKind, number>;
  statuses: Record<OportunidadeStatusFilter, number>;
  countries: CountryCount[];
  languages: LanguageCount[];
  scholarship: number;
  ufscSelection: number;
  online: number;
};
