import Constants from 'expo-constants';
import {
  normalizeWorkerArticle,
  normalizeWorkerCluster,
  stripHtmlAndCollapse,
  type HealthSnapshot,
  type KarnatakaTopic,
  type NewsCategory,
  type NewsScope,
  type NexisArticle,
  type NexisCluster,
  type StoryPastContext,
} from '@/types/news';

const DEFAULT_EDGE_URL = 'https://nexis-edge.nexis-edge-worker.workers.dev';

export function getNexisEdgeBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_NEXIS_EDGE_URL;
  const fromExtra = Constants.expoConfig?.extra?.nexisEdgeUrl as string | undefined;
  const base = (fromEnv || fromExtra || DEFAULT_EDGE_URL).trim();
  return base.replace(/\/+$/, '');
}

async function edgeFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const res = await fetch(`${getNexisEdgeBaseUrl()}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : null),
        ...init?.headers,
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      throw new Error(`Edge API ${res.status}: ${msg || res.statusText}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchHealth(): Promise<HealthSnapshot> {
  const raw = await edgeFetch<{
    status?: string;
    service?: string;
    timestamp?: string;
    providers?: Record<string, boolean>;
  }>('/v1/health');
  const p = raw.providers ?? {};
  return {
    status: raw.status ?? 'ok',
    service: raw.service ?? 'nexis-edge',
    edgeTimestamp: raw.timestamp ?? new Date().toISOString(),
    providers: {
      newsdata: Boolean(p.newsdata),
      gnews: Boolean(p.gnews),
      serpapi: Boolean(p.serpapi),
      apify: Boolean(p.apify),
      rss: p.rss !== false,
      aiGateway: Boolean(p.aiGateway),
    },
  };
}

export async function fetchFeed(params?: {
  scope?: NewsScope;
  category?: NewsCategory | string;
  limit?: number;
}): Promise<{ articles: NexisArticle[]; cachedAt: string | null }> {
  const sp = new URLSearchParams();
  if (params?.scope && params.scope !== 'all') sp.set('scope', params.scope);
  if (params?.category && params.category !== 'All') sp.set('category', params.category);
  sp.set('limit', String(params?.limit ?? 24));

  const raw = await edgeFetch<{
    articles?: Array<Record<string, unknown>>;
    cachedAt?: string;
  }>(`/v1/feed?${sp.toString()}`);

  const rows = Array.isArray(raw.articles) ? raw.articles : [];
  return {
    articles: rows.map(normalizeWorkerArticle),
    cachedAt: raw.cachedAt ?? null,
  };
}

export async function fetchKarnatakaFeed(params?: {
  topic?: KarnatakaTopic;
  limit?: number;
}): Promise<{ articles: NexisArticle[]; todayCount: number }> {
  const sp = new URLSearchParams();
  if (params?.topic && params.topic !== 'all') sp.set('topic', params.topic);
  sp.set('limit', String(params?.limit ?? 20));

  const raw = await edgeFetch<{
    articles?: Array<Record<string, unknown>>;
    todayCount?: number;
  }>(`/v1/karnataka?${sp.toString()}`);

  const rows = Array.isArray(raw.articles) ? raw.articles : [];
  return {
    articles: rows.map(normalizeWorkerArticle),
    todayCount: typeof raw.todayCount === 'number' ? raw.todayCount : rows.length,
  };
}

export async function fetchClusters(limit = 6): Promise<NexisCluster[]> {
  const raw = await edgeFetch<{ clusters?: Array<Record<string, unknown>> }>(
    `/v1/clusters?limit=${limit}`
  );
  const rows = Array.isArray(raw.clusters) ? raw.clusters : [];
  return rows.map(normalizeWorkerCluster);
}

export async function searchStories(params: {
  query: string;
  scope?: NewsScope;
  category?: NewsCategory | string;
  limit?: number;
}): Promise<{ mode: string; count: number; results: NexisArticle[] }> {
  const raw = await edgeFetch<{
    mode?: string;
    count?: number;
    results?: Array<Record<string, unknown>>;
    articles?: Array<Record<string, unknown>>;
  }>('/v1/search', {
    method: 'POST',
    body: JSON.stringify({
      query: params.query.trim(),
      ...(params.scope && params.scope !== 'all' ? { scope: params.scope } : null),
      ...(params.category && params.category !== 'All' ? { category: params.category } : null),
      limit: params.limit ?? 20,
    }),
  });

  const list = Array.isArray(raw.results)
    ? raw.results
    : Array.isArray(raw.articles)
      ? raw.articles
      : [];

  return {
    mode: raw.mode ?? 'hybrid',
    count: typeof raw.count === 'number' ? raw.count : list.length,
    results: list.map(normalizeWorkerArticle),
  };
}

export async function fetchStoryPastContext(
  article: NexisArticle
): Promise<StoryPastContext> {
  const raw = await edgeFetch<Record<string, unknown>>('/v1/article-context', {
    method: 'POST',
    body: JSON.stringify({
      id: article.id,
      cluster_id: article.clusterId ?? undefined,
      canonical_url: article.canonicalUrl,
      publisher_domain: article.publisherDomain,
      title: article.title,
      excerpt: article.detailExcerpt,
      publisher_name: article.sourceName,
      published_at: article.publishedAt,
      ai_summary: article.aiSummary ?? undefined,
    }),
  });

  const timelineRaw = Array.isArray(raw.timeline) ? raw.timeline : [];
  const highlightsRaw = Array.isArray(raw.sourceHighlights) ? raw.sourceHighlights : [];
  const entityRaw =
    raw.entityContext && typeof raw.entityContext === 'object'
      ? (raw.entityContext as Record<string, unknown>)
      : null;

  return {
    strictQueryUsed: stripHtmlAndCollapse(String(raw.strictQueryUsed ?? article.title)),
    matchedCount: Number(raw.matchedCount ?? timelineRaw.length),
    backgroundSummary:
      stripHtmlAndCollapse(String(raw.backgroundSummary ?? '')) ||
      `No prior background events returned for "${article.title}". Open the canonical article for full reporting.`,
    resolvedSourceUrl: String(raw.resolvedSourceUrl ?? article.canonicalUrl),
    sourceSummary: stripHtmlAndCollapse(String(raw.sourceSummary ?? article.detailExcerpt)),
    sourceHighlights: highlightsRaw
      .map((item) => stripHtmlAndCollapse(String(item)))
      .filter(Boolean)
      .slice(0, 4),
    entityContext: entityRaw
      ? {
          title: stripHtmlAndCollapse(String(entityRaw.title ?? '')),
          description: entityRaw.description
            ? stripHtmlAndCollapse(String(entityRaw.description))
            : undefined,
          extract: stripHtmlAndCollapse(String(entityRaw.extract ?? '')),
          url: String(entityRaw.url ?? article.canonicalUrl),
        }
      : null,
    timeline: timelineRaw.map((entry) => {
      const e = entry as Record<string, unknown>;
      return {
        timestamp: String(e.timestamp ?? article.publishedAt),
        title: stripHtmlAndCollapse(String(e.title ?? article.title)),
        detail: stripHtmlAndCollapse(String(e.detail ?? '')),
        publisher: stripHtmlAndCollapse(String(e.publisher ?? article.sourceName)),
        url: String(e.url ?? article.canonicalUrl),
        isCurrent: Boolean(e.isCurrent),
      };
    }),
  };
}
