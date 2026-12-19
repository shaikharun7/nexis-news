import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  classifyKarnatakaTopicCategory,
  fetchKarnatakaLiveNews,
  isKarnatakaRelevantArticle,
} from '@/lib/nexis/ingest-providers';
import { queryFeedArticles } from '@/lib/nexis/queries';
import type { KarnatakaTopic, NexisArticle } from '@/types/nexis';

const karnatakaQuerySchema = z.object({
  topic: z
    .enum(['all', 'politics', 'cricket', 'civic', 'business_tech'])
    .optional()
    .default('all'),
  limit: z.coerce.number().int().min(4).max(30).optional().default(18),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = karnatakaQuerySchema.safeParse({
      topic: searchParams.get('topic') ?? undefined,
      limit: searchParams.get('limit') ?? undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'validation_error', message: 'Invalid Karnataka topic query.' },
        { status: 400 }
      );
    }

    const { topic, limit } = parsed.data as { topic: KarnatakaTopic; limit: number };
    const nowIso = new Date().toISOString();
    const nowMs = Date.parse(nowIso);

    const [liveRes, dbArticles] = await Promise.all([
      fetchKarnatakaLiveNews({ topic, limit, env: process.env, nowIso }),
      queryFeedArticles({ scope: 'india', limit: 36 }).catch(() => [] as NexisArticle[]),
    ]);

    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const combined: NexisArticle[] = [];

    const pushUnique = (item: NexisArticle) => {
      const urlKey = item.canonical_url.toLowerCase().trim();
      const titleKey = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (!urlKey || !titleKey || seenUrls.has(urlKey) || seenTitles.has(titleKey)) return;
      seenUrls.add(urlKey);
      seenTitles.add(titleKey);
      combined.push(item);
    };

    for (const live of liveRes.articles) {
      pushUnique(live);
    }

    for (const dbItem of dbArticles) {
      if (!isKarnatakaRelevantArticle(dbItem.title, dbItem.excerpt, topic)) continue;
      const pubMs = Date.parse(dbItem.published_at);
      if (!Number.isNaN(pubMs) && nowMs - pubMs > 21 * 86_400_000) continue;
      pushUnique({
        ...dbItem,
        category: classifyKarnatakaTopicCategory(dbItem.title, dbItem.excerpt),
      });
    }

    combined.sort(
      (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)
    );

    const capped = combined.slice(0, limit);
    const todayCount = capped.filter((a) => {
      const pubMs = Date.parse(a.published_at);
      return !Number.isNaN(pubMs) && nowMs - pubMs <= 24 * 3_600_000;
    }).length;

    return NextResponse.json(
      {
        region: 'karnataka',
        topic,
        count: capped.length,
        todayCount,
        articles: capped,
        fetchedAt: nowIso,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: 'karnataka_feed_error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to load live Karnataka news right now.',
      },
      { status: 500 }
    );
  }
}
