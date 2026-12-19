import { NextResponse } from 'next/server';
import { embed, generateText, Output } from 'ai';
import { metric } from '@vercel/functions';
import { z } from 'zod';
import {
  fetchLiveMultiSourceSearchArticles,
  type LiveSearchArticle,
} from '@/lib/nexis/ingest-providers';
import { searchArticlesSemanticOrFts } from '@/lib/nexis/queries';

const searchSchema = z.object({
  query: z.string().trim().min(1).max(300),
  scope: z.enum(['all', 'india', 'global_india_impact']).optional(),
  category: z.string().trim().max(48).optional(),
  limit: z.number().int().min(1).max(30).optional(),
  includeGoogleNews: z.boolean().optional(),
});

const batchBriefSchema = z.object({
  briefs: z.array(
    z.object({
      index: z.number().int(),
      ai_summary: z.string(),
      ai_india_impact_analysis: z.string(),
      ai_key_takeaways: z.array(z.string()).min(2).max(3),
    })
  ),
});

async function enrichWithGatewayAi(items: LiveSearchArticle[]): Promise<LiveSearchArticle[]> {
  if (items.length === 0) return items;
  const targets = items.slice(0, 6);
  try {
    const { output } = await generateText({
      model: 'google/gemini-2.5-flash',
      abortSignal: AbortSignal.timeout(4500),
      output: Output.object({ schema: batchBriefSchema }),
      prompt: [
        'For each news metadata item below, write a concise 1-sentence factual summary grounded strictly in the provided title/excerpt, a probabilistic 1-sentence India impact assessment, and 2 short takeaways. Never state unverified motives as fact.',
        JSON.stringify(
          targets.map((t, index) => ({
            index,
            publisher: t.publisher_name,
            scope: t.region_scope,
            category: t.category,
            title: t.title,
            excerpt: t.excerpt,
          }))
        ),
      ].join('\n'),
    });
    if (!output?.briefs) return items;
    const map = new Map(output.briefs.map((b) => [b.index, b]));
    return items.map((item, idx) => {
      const enriched = map.get(idx);
      if (!enriched) return item;
      return {
        ...item,
        ai_summary: enriched.ai_summary,
        ai_india_impact_analysis: enriched.ai_india_impact_analysis,
        ai_key_takeaways: enriched.ai_key_takeaways,
        ai_generated: true,
        ai_model: 'google/gemini-2.5-flash',
      };
    });
  } catch {
    return items;
  }
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  try {
    const raw = await request.json();
    const parsed = searchSchema.safeParse(raw);
    if (!parsed.success) {
      metric('nexis.search.requests', 1, { outcome: 'validation_error' });
      return NextResponse.json(
        { error: 'validation_error', message: 'Provide a valid search query (1-300 chars).' },
        { status: 400 }
      );
    }

    const { query, scope, category, limit, includeGoogleNews } = parsed.data;
    let queryEmbedding: number[] | null = null;
    const hasGatewayAuth = Boolean(
      process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
    );

    if (hasGatewayAuth) {
      try {
        const { embedding } = await embed({
          model: 'openai/text-embedding-3-small',
          value: query,
        });
        queryEmbedding = embedding;
      } catch {
        queryEmbedding = null;
      }
    }

    const dbPromise = searchArticlesSemanticOrFts({
      query,
      scope: scope ?? 'all',
      category: category ?? 'All',
      limit: limit ?? 20,
      embedding: queryEmbedding,
    });
    const livePromise =
      includeGoogleNews === false
        ? Promise.resolve({ articles: [] as LiveSearchArticle[], googleNewsCount: 0 })
        : fetchLiveMultiSourceSearchArticles(query, process.env, 12);

    const [{ mode, results: dbResults }, livePayload] = await Promise.all([dbPromise, livePromise]);

    const liveItems = hasGatewayAuth
      ? await enrichWithGatewayAi(livePayload.articles)
      : livePayload.articles;

    const seenKeys = new Set<string>();
    const combined: LiveSearchArticle[] = [...dbResults];
    for (const item of dbResults) {
      seenKeys.add(item.canonical_url.toLowerCase());
      seenKeys.add(item.title.toLowerCase().trim());
    }

    let addedLiveCount = 0;
    for (const g of liveItems) {
      const urlKey = g.canonical_url.toLowerCase();
      const titleKey = g.title.toLowerCase().trim();
      if (seenKeys.has(urlKey) || seenKeys.has(titleKey)) continue;
      seenKeys.add(urlKey);
      seenKeys.add(titleKey);
      combined.push(g);
      addedLiveCount += 1;
    }

    metric('nexis.search.requests', 1, { outcome: 'success', mode });
    return NextResponse.json(
      {
        mode,
        dbCount: dbResults.length,
        googleNewsCount: addedLiveCount,
        count: combined.length,
        results: combined,
        searchedAt: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    metric('nexis.search.requests', 1, { outcome: 'error' });
    return NextResponse.json(
      {
        error: 'search_error',
        message: error instanceof Error ? error.message : 'Semantic search failed.',
      },
      { status: 500 }
    );
  } finally {
    metric('nexis.search.duration_ms', performance.now() - startedAt);
  }
}
