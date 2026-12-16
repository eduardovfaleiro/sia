export type OportunidadeStatus = 'aberta' | 'encerrada' | 'prazo_nao_informado' | 'sem_ficha';

export type OportunidadeScholarship = 'sim' | 'nao' | 'nao_informado';

export type OportunidadeAudience = 'graduacao' | 'pos_graduacao' | 'docentes_pesquisadores' | 'outros';

export type Oportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: string;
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

export type OportunidadeStatusFilter = 'em_aberto' | 'encerradas' | 'todas';

export type OportunidadesFilters = {
  status: OportunidadeStatusFilter;
  country: string | null;
  scholarshipOnly: boolean;
};

export type CountryCount = { code: string; total: number };

export type OportunidadesFilterOptions = {
  statuses: Record<OportunidadeStatusFilter, number>;
  countries: CountryCount[];
};
