import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildStoryPastContext,
  deriveCrossSourceSummaryFallback,
  extractStrictStoryTokens,
  fetchLiveMultiSourceSearchArticles,
  fetchSourceEnrichment,
  selectStrictlyRelatedPastArticles,
  type StoryPastCandidate,
} from '@/lib/nexis/ingest-providers';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { StoryPastContext } from '@/types/nexis';

const contextRequestSchema = z.object({
  id: z.string().optional(),
  cluster_id: z.string().nullable().optional(),
  canonical_url: z.string().min(1),
  publisher_domain: z.string().optional(),
  title: z.string().min(1).max(400),
  excerpt: z.string().optional().default(''),
  publisher_name: z.string().optional().default('Publisher'),
  published_at: z.string().min(1),
  ai_summary: z.string().nullable().optional(),
});

const contextCache = new Map<string, { expiresAt: number; data: StoryPastContext }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = contextRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'validation_error', message: 'Invalid article payload.' },
        { status: 400 }
      );
    }

    const article = parsed.data;
    const cacheKey = `${article.canonical_url.toLowerCase()}::${article.title.toLowerCase()}`;
    const cached = contextCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return NextResponse.json(cached.data, { headers: { 'Cache-Control': 'no-store' } });
    }

    const strictTokens = extractStrictStoryTokens(article.title);
    const strictQuery = strictTokens.slice(0, 4).join(' ');

    const supabase = createServerSupabaseClient();
    const dbPromise = supabase
      .from('articles')
      .select('id,cluster_id,canonical_url,title,excerpt,publisher_name,published_at,ai_summary')
      .lt('published_at', article.published_at)
      .order('published_at', { ascending: false })
      .limit(80);

    const livePromise =
      strictQuery.length >= 3
        ? fetchLiveMultiSourceSearchArticles(strictQuery, process.env, 10)
        : Promise.resolve({ articles: [], googleNewsCount: 0 });

    const enrichPromise = fetchSourceEnrichment(article, process.env);

    const [dbRes, liveRes, enrichment] = await Promise.all([dbPromise, livePromise, enrichPromise]);
    const dbRows = (dbRes.data ?? []) as StoryPastCandidate[];
    const combinedCandidates: StoryPastCandidate[] = [
      ...dbRows,
      ...liveRes.articles.map((a) => ({
        id: a.id,
        cluster_id: a.cluster_id,
        canonical_url: a.canonical_url,
        title: a.title,
        excerpt: a.excerpt,
        publisher_name: a.publisher_name,
        published_at: a.published_at,
        ai_summary: a.ai_summary,
      })),
    ];

    const fallbackSummary =
      !enrichment.sourceSummary
        ? deriveCrossSourceSummaryFallback(article, combinedCandidates)
        : null;

    const finalSourceUrl = enrichment.resolvedSourceUrl ?? fallbackSummary?.resolvedSourceUrl ?? null;
    const finalSourceSummary = enrichment.sourceSummary ?? fallbackSummary?.sourceSummary ?? null;
    const finalSourceHighlights =
      enrichment.sourceHighlights.length > 0
        ? enrichment.sourceHighlights
        : (fallbackSummary?.sourceHighlights ?? []);

    const enrichedArticle = {
      ...article,
      excerpt: finalSourceSummary ?? article.excerpt,
    };

    const relatedPast = selectStrictlyRelatedPastArticles(enrichedArticle, combinedCandidates, 5);
    const pastContext = buildStoryPastContext(enrichedArticle, relatedPast);

    const responsePayload: StoryPastContext = {
      ...pastContext,
      resolvedSourceUrl: finalSourceUrl,
      sourceSummary: finalSourceSummary,
      sourceHighlights: finalSourceHighlights,
      entityContext: enrichment.entityContext,
    };

    if (finalSourceSummary) {
      if (contextCache.size >= 40) {
        const oldestKey = contextCache.keys().next().value;
        if (oldestKey) contextCache.delete(oldestKey);
      }
      contextCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: responsePayload });
    }

    return NextResponse.json(responsePayload, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'context_error',
        message: error instanceof Error ? error.message : 'Unable to retrieve related past context.',
      },
      { status: 500 }
    );
  }
}
