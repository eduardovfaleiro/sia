import { desc } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidadesAi } from './oportunidades.schema.ts';
import type { OportunidadeAudience, OportunidadeScholarship, OportunidadeStatus } from './oportunidades.types.ts';

export type StoredOportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: string;
  deadline: string | null;
  status: OportunidadeStatus;
  countries: string[] | null;
  scholarship: OportunidadeScholarship | null;
  audience: OportunidadeAudience[] | null;
};

export type PageRequest = { page: number; pageSize: number };

export async function findActiveOportunidades({ page, pageSize }: PageRequest): Promise<StoredOportunidade[]> {
  return db
    .select({
      id: oportunidadesAi.id,
      title: oportunidadesAi.title,
      link: oportunidadesAi.link,
      publishedAt: oportunidadesAi.publishedAt,
      deadline: oportunidadesAi.deadline,
      status: oportunidadesAi.status,
      countries: oportunidadesAi.countries,
      scholarship: oportunidadesAi.scholarship,
      audience: oportunidadesAi.audience,
    })
    .from(oportunidadesAi)
    .orderBy(desc(oportunidadesAi.publishedAt), desc(oportunidadesAi.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

export async function countActiveOportunidades(): Promise<number> {
  return db.$count(oportunidadesAi);
}
