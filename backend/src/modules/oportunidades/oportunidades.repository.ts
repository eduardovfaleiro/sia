import { desc, eq, isNull } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidades, oportunidadesAi } from './oportunidades.schema.ts';
import type { OportunidadeAudience, OportunidadeScholarship, OportunidadeStatus } from './oportunidades.types.ts';

export type StoredOportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: Date;
  contentHtml: string;
  deadline: string | null;
  status: OportunidadeStatus;
  countries: string[] | null;
  scholarship: OportunidadeScholarship | null;
  audience: OportunidadeAudience[] | null;
};

export type PageRequest = { page: number; pageSize: number };

const isActive = isNull(oportunidades.removedAt);

export async function findActiveOportunidades({ page, pageSize }: PageRequest): Promise<StoredOportunidade[]> {
  return db
    .select({
      id: oportunidades.id,
      title: oportunidades.title,
      link: oportunidades.link,
      publishedAt: oportunidades.publishedAt,
      contentHtml: oportunidades.contentHtml,
      deadline: oportunidadesAi.deadline,
      status: oportunidadesAi.status,
      countries: oportunidadesAi.countries,
      scholarship: oportunidadesAi.scholarship,
      audience: oportunidadesAi.audience,
    })
    .from(oportunidades)
    .innerJoin(oportunidadesAi, eq(oportunidadesAi.id, oportunidades.id))
    .where(isActive)
    .orderBy(desc(oportunidades.publishedAt), desc(oportunidades.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
}

export async function countActiveOportunidades(): Promise<number> {
  return db.$count(oportunidades, isActive);
}
