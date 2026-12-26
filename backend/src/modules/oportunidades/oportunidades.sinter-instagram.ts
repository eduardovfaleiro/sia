import { addUsage, type AiClient, type AiUsage } from '../../shared/ai-client.ts';
import type { InstagramMedia, InstagramReader } from '../../shared/instagram-reader.ts';
import type {
  findRepeated,
  KnownPublication,
  PostReading,
  readInstagramPost,
} from './oportunidades.sinter-instagram-reading.ts';
import {
  findAnalyzedMediaIds,
  findKnownPublications,
  findLastIngestionId,
  findRecentInstagramPublications,
  findUncomparedSitePublications,
  replaceWithSitePublication,
  saveComparison,
  saveDiscardedPost,
  saveNewPublication,
  toDay,
} from './oportunidades.sinter-instagram-store.ts';

const RECENT_POSTS = 30;
const MAX_CONSECUTIVE_FAILURES = 3;
const EXCERPT_CHARS = 300;

export type SinterInstagramRun = {
  reader: InstagramReader;
  username: string;
  ai: AiClient;
  readPost: typeof readInstagramPost;
  findRepeated: typeof findRepeated;
  downloadImage: (url: string) => Promise<string>;
  dryRun: boolean;
};

export type PostDecision = {
  link: string;
  title: string;
  status: 'adicionada' | 'repetida' | 'irrelevante';
  duplicateOf: number | null;
  duplicateOfTitle: string | null;
  publishedAt: string;
  excerpt: { caption: string; transcription: string } | null;
};

export type SinterInstagramSummary = {
  fetched: number;
  alreadyAnalyzed: number;
  added: number;
  repeated: number;
  irrelevant: number;
  replaced: number;
  failed: number;
  decisions: PostDecision[];
  usage: AiUsage;
};

type Attempt = (what: string, action: () => Promise<void>) => Promise<void>;

export async function runSinterInstagram(run: SinterInstagramRun): Promise<SinterInstagramSummary> {
  const posts = await run.reader.recentPosts(run.username, RECENT_POSTS);
  const analyzed = await findAnalyzedMediaIds(posts.map((post) => post.id));
  const pending = posts
    .filter((post) => !analyzed.has(post.id))
    .toSorted((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime());
  const summary: SinterInstagramSummary = {
    fetched: posts.length,
    alreadyAnalyzed: posts.length - pending.length,
    added: 0,
    repeated: 0,
    irrelevant: 0,
    replaced: 0,
    failed: 0,
    decisions: [],
    usage: { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 },
  };

  let consecutiveFailures = 0;
  const stopped = () => consecutiveFailures >= MAX_CONSECUTIVE_FAILURES;
  const attempt: Attempt = async (what, action) => {
    if (stopped()) return;
    try {
      await action();
      consecutiveFailures = 0;
    } catch (error) {
      consecutiveFailures++;
      summary.failed++;
      console.warn(`${what} falhou: ${error instanceof Error ? error.message : error}`);
    }
  };

  await analyzePosts(run, pending, summary, attempt);
  await replaceWithSite(run, summary, attempt);

  if (stopped()) console.warn(`Leitura interrompida depois de ${MAX_CONSECUTIVE_FAILURES} falhas seguidas.`);
  return summary;
}

async function analyzePosts(
  run: SinterInstagramRun,
  pending: InstagramMedia[],
  summary: SinterInstagramSummary,
  attempt: Attempt,
): Promise<void> {
  if (pending.length === 0) return;

  const ingestionId = run.dryRun ? null : await findLastIngestionId();
  const known = await findKnownPublications();
  let simulatedId = Math.max(0, ...known.map((publication) => publication.id));

  const save = async (post: InstagramMedia, reading: PostReading, status: PostDecision['status']) => {
    if (status === 'adicionada') {
      known.push(
        ingestionId === null
          ? simulatePublication(++simulatedId, post, reading)
          : await saveNewPublication(post, reading, ingestionId),
      );
    } else if (ingestionId !== null) {
      await saveDiscardedPost(post, status, status === 'repetida' ? reading.duplicateOf : null);
    }
  };

  for (const post of pending) {
    await attempt(`Leitura do post ${post.permalink}`, async () => {
      const images: string[] = [];
      for (const url of post.imageUrls) images.push(await run.downloadImage(url));
      const input = { caption: post.caption, publishedAt: toDay(post.publishedAt), images };
      const { reading, usage } = await run.readPost(run.ai, input, known);
      addUsage(summary.usage, usage);

      const status = decide(reading);
      const original = status === 'repetida' ? findOffered(known, reading.duplicateOf!) : null;
      await save(post, reading, status);
      summary[COUNTERS[status]]++;
      summary.decisions.push({
        link: post.permalink,
        title: reading.title || post.caption.split('\n')[0]!,
        status,
        duplicateOf: original?.id ?? null,
        duplicateOfTitle: original?.title ?? null,
        publishedAt: input.publishedAt,
        excerpt: status === 'adicionada' ? { caption: post.caption, transcription: reading.transcription } : null,
      });
    });
  }
}

async function replaceWithSite(
  run: SinterInstagramRun,
  summary: SinterInstagramSummary,
  attempt: Attempt,
): Promise<void> {
  for (const publication of await findRecentInstagramPublications()) {
    const candidates = await findUncomparedSitePublications(publication.id);
    if (candidates.length === 0) continue;

    await attempt(`Comparação da publicação ${publication.id} com o site`, async () => {
      const { duplicateOf, usage } = await run.findRepeated(run.ai, publication, candidates);
      addUsage(summary.usage, usage);

      if (duplicateOf === null) {
        if (!run.dryRun) await saveComparison(publication.id, candidates.map((candidate) => candidate.id));
        return;
      }
      const original = findOffered(candidates, duplicateOf);
      if (!run.dryRun) await replaceWithSitePublication(publication.id, original.id);
      summary.replaced++;
      summary.decisions.push({
        link: `publicação ${publication.id}`,
        title: publication.title,
        status: 'repetida',
        duplicateOf: original.id,
        duplicateOfTitle: original.title,
        publishedAt: publication.publishedAt,
        excerpt: null,
      });
    });
  }
}

export function describeDecision(decision: PostDecision): string {
  const { title, status, duplicateOf, duplicateOfTitle, link, publishedAt, excerpt } = decision;
  const original = duplicateOf === null ? '' : ` de "${duplicateOfTitle}" (id ${duplicateOf})`;
  const content = excerpt ? ` | legenda: ${shorten(excerpt.caption)} | artes: ${shorten(excerpt.transcription)}` : '';
  return `- [${status}${original}] ${title} (${link}), post de ${publishedAt}${content}`;
}

function shorten(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > EXCERPT_CHARS ? `${line.slice(0, EXCERPT_CHARS)}…` : line;
}

const COUNTERS = { adicionada: 'added', repetida: 'repeated', irrelevante: 'irrelevant' } as const;

function decide({ relevant, title, duplicateOf }: PostReading): PostDecision['status'] {
  if (!relevant) return 'irrelevante';
  if (duplicateOf !== null) return 'repetida';
  if (!title.trim()) throw new Error('A IA não deu um título ao post');
  return 'adicionada';
}

function findOffered(offered: KnownPublication[], id: number): KnownPublication {
  const publication = offered.find((item) => item.id === id);
  if (!publication) throw new Error(`A IA apontou uma publicação que não foi oferecida: ${id}`);
  return publication;
}

function simulatePublication(id: number, post: InstagramMedia, { title, transcription }: PostReading): KnownPublication {
  const summary = `${post.caption}\n\n${transcription}`.slice(0, 300);
  return { id, title, publishedAt: toDay(post.publishedAt), deadline: null, summary };
}
