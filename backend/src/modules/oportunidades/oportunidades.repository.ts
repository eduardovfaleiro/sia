import { desc, isNull } from 'drizzle-orm';
import { db } from '../../shared/db.ts';
import { oportunidades } from './oportunidades.schema.ts';

export type StoredOportunidade = {
  id: number;
  title: string;
  link: string;
  publishedAt: Date;
  contentHtml: string;
};

export async function findActiveOportunidades(): Promise<StoredOportunidade[]> {
  return db
    .select({
      id: oportunidades.id,
      title: oportunidades.title,
      link: oportunidades.link,
      publishedAt: oportunidades.publishedAt,
      contentHtml: oportunidades.contentHtml,
    })
    .from(oportunidades)
    .where(isNull(oportunidades.removedAt))
    .orderBy(desc(oportunidades.publishedAt), desc(oportunidades.id));
}
