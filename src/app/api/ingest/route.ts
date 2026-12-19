import { NextResponse } from 'next/server';
import { embedMany, generateText, Output } from 'ai';
import { metric } from '@vercel/functions';
import { z } from 'zod';
import {
  fetchSourceCandidates,
  type IngestCandidate,
  type IngestSourceConfig,
} from '@/lib/nexis/ingest-providers';
import { createServerSupabaseClient, createServiceRoleSupabaseClient } from '@/lib/supabase/server';

const impactOutputSchema = z.object({
  ai_summary: z.string(),
  ai_key_takeaways: z.array(z.string()).min(2).max(4),
  ai_india_impact_analysis: z.string(),
  india_impact_score: z.number().int().min(0).max(100),
  india_impact_label: z.enum([
    'Direct Policy',
    'High Impact',
    'Moderate Impact',
    'Direct Coverage',
    'Watchlist',
  ]),
});

export async function GET() {
  const supabase = createServerSupabaseClient();
  const [sourcesRes, runsRes] = await Promise.all([
    supabase.from('sources').select('*').order('provider_type', { ascending: true }),
    supabase.from('ingestion_runs').select('*').order('started_at', { ascending: false }).limit(8),
  ]);

  if (sourcesRes.error) {
    return NextResponse.json({ error: sourcesRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    sources: sourcesRes.data ?? [],
    runs: runsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const startedAt = performance.now();

  const expectedSecret = process.env.NEXIS_INGEST_SECRET;
  if (expectedSecret) {
    const auth = request.headers.get('Authorization');
    if (auth !== `Bearer ${expectedSecret}`) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
  }

  const adminClient = createServiceRoleSupabaseClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        error: 'missing_service_role',
        message:
          'Live database writes require server-side SUPABASE_SERVICE_ROLE_KEY or triggering your n8n ingestion workflow.',
      },
      { status: 503 }
    );
  }

  try {
    const { data: activeSources } = await adminClient
      .from('sources')
      .select('id,slug,name,provider_type,provider_name,feed_url,region_focus,category_default')
      .eq('is_active', true);

    const collectedAt = new Date().toISOString();
    const sourcesList = (activeSources ?? []) as IngestSourceConfig[];
    const results = await Promise.all(
      sourcesList.map((src) => fetchSourceCandidates(src, collectedAt, process.env))
    );

    const deduped = new Map<string, IngestCandidate>();
    const syncedSourceIds: string[] = [];
    for (let i = 0; i < results.length; i += 1) {
      const res = results[i];
      if (res.status === 'synced') syncedSourceIds.push(sourcesList[i].id);
      for (const candidate of res.candidates) {
        if (!deduped.has(candidate.canonical_url)) {
          deduped.set(candidate.canonical_url, candidate);
        }
      }
    }

    const candidates = [...deduped.values()];
    const hasGatewayAuth = Boolean(
      process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
    );

    const enrichedRows = [];
    for (const item of candidates.slice(0, 16)) {
      let aiFields = {
        ai_summary: `Reported by ${item.publisher_name}: ${item.excerpt}`,
        ai_key_takeaways: [`Source: ${item.publisher_name} (${item.canonical_url})`],
        ai_india_impact_analysis:
          item.region_scope === 'india'
            ? 'Direct Indian coverage; awaiting deeper sector synthesis.'
            : 'Global development flagged for potential India trade or policy monitoring.',
        india_impact_score: item.region_scope === 'india' ? 78 : 68,
        india_impact_label: item.region_scope === 'india' ? 'Direct Coverage' : 'Watchlist',
        ai_generated: false,
        ai_model: null as string | null,
      };

      if (hasGatewayAuth) {
        try {
          const { output } = await generateText({
            model: 'google/gemini-2.5-flash',
            output: Output.object({ schema: impactOutputSchema }),
            prompt: [
              'Analyze strictly from this news metadata. Never invent facts or assert unverified motives.',
              `Publisher: ${item.publisher_name}`,
              `Scope: ${item.region_scope}`,
              `Title: ${item.title}`,
              `Excerpt: ${item.excerpt}`,
            ].join('\n'),
          });
          if (output) {
            aiFields = {
              ...output,
              ai_generated: true,
              ai_model: 'google/gemini-2.5-flash',
            };
          }
        } catch {
          // Retain metadata-only brief if gateway call fails
        }
      }

      const { provider_slug, provider_name, ...dbFields } = item;
      enrichedRows.push({
        ...dbFields,
        ...aiFields,
        ai_citations: [{ publisher: item.publisher_name, url: item.canonical_url }],
        metadata: { provider: provider_name, source_slug: provider_slug },
      });
    }

    if (enrichedRows.length > 0) {
      const { data: upserted, error: upsertError } = await adminClient
        .from('articles')
        .upsert(enrichedRows, { onConflict: 'canonical_url' })
        .select('id,title,excerpt,ai_india_impact_analysis');

      if (upsertError) throw new Error(upsertError.message);

      if (syncedSourceIds.length > 0) {
        await adminClient
          .from('sources')
          .update({ last_fetched_at: collectedAt })
          .in('id', syncedSourceIds);
      }

      if (hasGatewayAuth && upserted && upserted.length > 0) {
        try {
          const { embeddings } = await embedMany({
            model: 'openai/text-embedding-3-small',
            values: upserted.map(
              (a) => `${a.title}. ${a.excerpt}. ${a.ai_india_impact_analysis ?? ''}`
            ),
          });
          await adminClient.from('article_embeddings').upsert(
            upserted.map((a, idx) => ({
              article_id: a.id,
              embedding: `[${embeddings[idx].join(',')}]`,
              embedding_model: 'openai/text-embedding-3-small',
            })),
            { onConflict: 'article_id' }
          );
        } catch {
          // Embedding step optional when gateway auth lacks embedding permissions
        }
      }

      await adminClient.from('ingestion_runs').insert({
        pipeline_name: 'nextjs-multi-source-sync',
        provider: 'multi',
        fetched_count: candidates.length,
        inserted_count: enrichedRows.length,
        clustered_count: 0,
        status: 'success',
        started_at: collectedAt,
        completed_at: new Date().toISOString(),
      });
    }

    metric('nexis.ingest.articles', enrichedRows.length, { outcome: 'success' });
    return NextResponse.json({
      fetched: candidates.length,
      upserted: enrichedRows.length,
      collectedAt,
      providers: results.map(({ slug, provider, status, httpStatus, fetchedCount, errorMessage }) => ({
        slug,
        provider,
        status,
        httpStatus,
        fetchedCount,
        errorMessage,
      })),
    });
  } catch (error) {
    metric('nexis.ingest.articles', 0, { outcome: 'error' });
    return NextResponse.json(
      {
        error: 'ingest_error',
        message: error instanceof Error ? error.message : 'Ingestion failed.',
      },
      { status: 500 }
    );
  } finally {
    metric('nexis.ingest.duration_ms', performance.now() - startedAt);
  }
}
