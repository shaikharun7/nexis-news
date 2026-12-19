import { createServerSupabaseClient, createServiceRoleSupabaseClient } from '@/lib/supabase/server';
import type {
  IngestionRun,
  NexisArticle,
  NexisCluster,
  NexisSource,
  RegionScope,
} from '@/types/nexis';

function normalizeArticle(row: Record<string, unknown>): NexisArticle {
  const takeaways = Array.isArray(row.ai_key_takeaways)
    ? row.ai_key_takeaways.map((v) => String(v))
    : [];
  const citations = Array.isArray(row.ai_citations)
    ? row.ai_citations
        .filter((c): c is { publisher?: string; url?: string } => typeof c === 'object' && c !== null)
        .map((c) => ({
          publisher: String(c.publisher ?? 'Source'),
          url: String(c.url ?? row.canonical_url ?? '#'),
        }))
    : [];

  return {
    id: String(row.id),
    source_id: row.source_id ? String(row.source_id) : null,
    cluster_id: row.cluster_id ? String(row.cluster_id) : null,
    canonical_url: String(row.canonical_url),
    title: String(row.title),
    excerpt: String(row.excerpt ?? ''),
    author: row.author ? String(row.author) : null,
    publisher_name: String(row.publisher_name ?? 'Publisher'),
    publisher_domain: String(row.publisher_domain ?? ''),
    publisher_logo_url: row.publisher_logo_url ? String(row.publisher_logo_url) : null,
    region_scope: (row.region_scope === 'global_india_impact' ? 'global_india_impact' : 'india') as RegionScope,
    category: String(row.category ?? 'Policy'),
    india_impact_score: Number(row.india_impact_score ?? 70),
    india_impact_label: String(row.india_impact_label ?? 'Direct Coverage'),
    ai_summary: row.ai_summary ? String(row.ai_summary) : null,
    ai_key_takeaways: takeaways,
    ai_india_impact_analysis: row.ai_india_impact_analysis
      ? String(row.ai_india_impact_analysis)
      : null,
    ai_citations: citations,
    ai_generated: Boolean(row.ai_generated),
    ai_model: row.ai_model ? String(row.ai_model) : null,
    published_at: String(row.published_at),
    collected_at: String(row.collected_at),
    similarity: typeof row.similarity === 'number' ? row.similarity : undefined,
  };
}

export async function getInitialDashboardData() {
  const supabase = createServerSupabaseClient();

  const [articlesRes, clustersRes, sourcesRes, runsRes] = await Promise.all([
    supabase
      .from('articles')
      .select(
        'id,source_id,cluster_id,canonical_url,title,excerpt,author,publisher_name,publisher_domain,publisher_logo_url,region_scope,category,india_impact_score,india_impact_label,ai_summary,ai_key_takeaways,ai_india_impact_analysis,ai_citations,ai_generated,ai_model,published_at,collected_at'
      )
      .order('published_at', { ascending: false })
      .limit(36),
    supabase
      .from('story_clusters')
      .select('*')
      .order('last_updated_at', { ascending: false })
      .limit(8),
    supabase
      .from('sources')
      .select('*')
      .order('region_focus', { ascending: true }),
    supabase
      .from('ingestion_runs')
      .select('*')
      .order('started_at', { ascending: false })
      .limit(5),
  ]);

  if (articlesRes.error) throw new Error(articlesRes.error.message);

  return {
    articles: (articlesRes.data ?? []).map((r) => normalizeArticle(r as Record<string, unknown>)),
    clusters: (clustersRes.data ?? []) as NexisCluster[],
    sources: (sourcesRes.data ?? []) as NexisSource[],
    runs: (runsRes.data ?? []) as IngestionRun[],
  };
}

export async function queryFeedArticles(options: {
  scope?: string | null;
  category?: string | null;
  limit?: number;
}) {
  const supabase = createServerSupabaseClient();
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 50);

  let query = supabase
    .from('articles')
    .select(
      'id,source_id,cluster_id,canonical_url,title,excerpt,author,publisher_name,publisher_domain,publisher_logo_url,region_scope,category,india_impact_score,india_impact_label,ai_summary,ai_key_takeaways,ai_india_impact_analysis,ai_citations,ai_generated,ai_model,published_at,collected_at'
    )
    .order('published_at', { ascending: false })
    .limit(limit);

  if (options.scope === 'india' || options.scope === 'global_india_impact') {
    query = query.eq('region_scope', options.scope);
  }
  if (options.category && options.category !== 'All') {
    query = query.eq('category', options.category);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);

  return (data ?? []).map((r) => normalizeArticle(r as Record<string, unknown>));
}

export async function searchArticlesSemanticOrFts(options: {
  query: string;
  scope?: string | null;
  category?: string | null;
  limit?: number;
  embedding?: number[] | null;
}) {
  const filterScope =
    options.scope === 'india' || options.scope === 'global_india_impact'
      ? options.scope
      : null;
  const filterCategory =
    options.category && options.category !== 'All' ? options.category : null;
  const matchCount = Math.min(Math.max(options.limit ?? 12, 1), 30);

  // Use pgvector match_articles strictly server-side with service role when embedding exists
  if (options.embedding && options.embedding.length === 1536) {
    const adminClient = createServiceRoleSupabaseClient();
    if (adminClient) {
      const { data, error } = await adminClient.rpc('match_articles', {
        query_embedding: `[${options.embedding.join(',')}]`,
        match_threshold: 0.25,
        match_count: matchCount,
        filter_scope: filterScope,
        filter_category: filterCategory,
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        return {
          mode: 'pgvector' as const,
          results: data.map((r) => normalizeArticle(r as Record<string, unknown>)),
        };
      }
    }
  }

  const publicClient = createServerSupabaseClient();
  const { data: ftsData, error: ftsError } = await publicClient.rpc('search_articles_fts', {
    search_query: options.query,
    match_count: matchCount,
    filter_scope: filterScope,
    filter_category: filterCategory,
  });

  if (ftsError) throw new Error(ftsError.message);

  return {
    mode: 'postgres_fts' as const,
    results: (ftsData ?? []).map((r: Record<string, unknown>) => normalizeArticle(r)),
  };
}
