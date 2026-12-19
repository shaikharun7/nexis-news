import { timingSafeEqual } from 'node:crypto';
import {
  buildSupabaseHeaders,
  extractStrictEdgeTokens,
  fetchEdgeArticleContext,
  fetchKarnatakaEdgeFeed,
  runScheduledIngestion,
  searchLiveEdgeProviders,
  type KarnatakaEdgeTopic,
} from './ingest.ts';

export type NexisEnv = Omit<
  Env,
  | 'ENVIRONMENT'
  | 'CACHE_TTL_SECONDS'
  | 'AI_GATEWAY_URL'
  | 'EMBEDDING_MODEL'
  | 'ALLOWED_ORIGINS'
> & {
  ENVIRONMENT?: string;
  CACHE_TTL_SECONDS?: string;
  AI_GATEWAY_URL?: string;
  EMBEDDING_MODEL?: string;
  ALLOWED_ORIGINS?: string;
  AI_GATEWAY_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  CACHE_PURGE_SECRET?: string;
  NEWSDATA_API_KEY?: string;
  GNEWS_API_KEY?: string;
  SERPAPI_API_KEY?: string;
  APIFY_API_KEY?: string;
  APIFY_ACTOR_ID?: string;
};

interface SearchRequestBody {
  query?: string;
  scope?: 'india' | 'global_india_impact' | 'all';
  category?: string;
  limit?: number;
}

interface ArticleContextRequestBody {
  id?: string;
  canonical_url?: string;
  publisher_domain?: string;
  title?: string;
  excerpt?: string;
  publisher_name?: string;
  published_at?: string;
  ai_summary?: string | null;
}

const VALID_SCOPES = new Set(['india', 'global_india_impact']);

function isLocalhostOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function isAllowedPreviewOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'nexis-news-mobile.pages.dev' ||
        u.hostname.endsWith('.nexis-news-mobile.pages.dev') ||
        u.hostname === 'nexis-expo-app.nexis-edge-worker.workers.dev')
    );
  } catch {
    return false;
  }
}

function getCorsHeaders(origin: string | null, allowedOriginsCsv?: string): Record<string, string> {
  const allowed = (allowedOriginsCsv ?? '*')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowOrigin =
    allowed.includes('*') ||
    (origin &&
      (allowed.includes(origin) ||
        isLocalhostOrigin(origin) ||
        isAllowedPreviewOrigin(origin)))
      ? origin ?? '*'
      : allowed[0] ?? 'https://nexisnews.vercel.app';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin',
  };
}

function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Powered-By': 'Nexis-Edge-Worker',
      ...extraHeaders,
    },
  });
}

function getCacheStorage(): Cache | null {
  try {
    const c = caches as unknown as { default?: Cache };
    return c?.default ?? null;
  } catch {
    return null;
  }
}

async function verifyBearerSecret(authHeader: string, expectedSecret?: string): Promise<boolean> {
  if (!expectedSecret) return false;
  const expectedHeader = `Bearer ${expectedSecret}`;
  const encoder = new TextEncoder();
  const [providedDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(authHeader)),
    crypto.subtle.digest('SHA-256', encoder.encode(expectedHeader)),
  ]);
  return timingSafeEqual(new Uint8Array(providedDigest), new Uint8Array(expectedDigest));
}

async function fetchSupabaseRest(
  env: NexisEnv,
  pathAndQuery: string,
  init?: RequestInit
): Promise<Response> {
  const baseUrl = (env.SUPABASE_URL ?? '').replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  return fetch(`${baseUrl}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      ...buildSupabaseHeaders(key),
      ...(init?.headers ?? {}),
    },
  });
}

async function createQueryEmbedding(env: NexisEnv, query: string): Promise<number[] | null> {
  if (!env.AI_GATEWAY_API_KEY) return null;
  const gatewayBase = (env.AI_GATEWAY_URL ?? 'https://ai-gateway.vercel.sh/v1').replace(/\/$/, '');
  const model = env.EMBEDDING_MODEL ?? 'openai/text-embedding-3-small';

  const res = await fetch(`${gatewayBase}/embeddings`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.AI_GATEWAY_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model, input: query }),
  });

  if (!res.ok) {
    console.warn(
      JSON.stringify({
        message: 'ai gateway embedding request failed',
        status: res.status,
      })
    );
    return null;
  }
  const data = (await res.json()) as { data?: Array<{ embedding?: number[] }> };
  return data.data?.[0]?.embedding ?? null;
}

export async function handleRequest(
  request: Request,
  env: NexisEnv,
  ctx?: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const cors = getCorsHeaders(origin, env.ALLOWED_ORIGINS);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  if (url.pathname === '/health' || url.pathname === '/v1/health') {
    return jsonResponse(
      {
        status: 'ok',
        service: 'nexis-edge',
        environment: env.ENVIRONMENT ?? 'production',
        timestamp: new Date().toISOString(),
        providers: {
          newsdata: Boolean(env.NEWSDATA_API_KEY?.trim()),
          gnews: Boolean(env.GNEWS_API_KEY?.trim()),
          serpapi: Boolean(env.SERPAPI_API_KEY?.trim()),
          apify: Boolean(env.APIFY_API_KEY?.trim()),
          rss: true,
          aiGateway: Boolean(env.AI_GATEWAY_API_KEY?.trim()),
        },
      },
      200,
      { ...cors, 'Cache-Control': 'no-store' }
    );
  }

  const cacheTtl = Math.max(30, Number.parseInt(env.CACHE_TTL_SECONDS ?? '120', 10) || 120);
  const edgeCache = getCacheStorage();

  // Edge-cached GET /v1/karnataka (live Karnataka Politics, Cricket, Civic & Tech)
  if (request.method === 'GET' && url.pathname === '/v1/karnataka') {
    const rawTopic = url.searchParams.get('topic') ?? 'all';
    const validTopics = new Set<KarnatakaEdgeTopic>(['all', 'politics', 'cricket', 'civic', 'business_tech']);
    const topic: KarnatakaEdgeTopic = validTopics.has(rawTopic as KarnatakaEdgeTopic)
      ? (rawTopic as KarnatakaEdgeTopic)
      : 'all';
    const limit = Math.min(
      Math.max(Number.parseInt(url.searchParams.get('limit') ?? '18', 10) || 18, 4),
      30
    );

    const cacheKey = new Request(url.toString(), { method: 'GET' });
    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        Object.entries(cors).forEach(([k, v]) => hitHeaders.set(k, v));
        hitHeaders.set('X-Nexis-Cache', 'HIT');
        return new Response(cached.body, { status: cached.status, headers: hitHeaders });
      }
    }

    let dbRows: Array<Record<string, unknown>> = [];
    if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        const dbRes = await fetchSupabaseRest(
          env,
          'articles?select=id,source_id,cluster_id,canonical_url,title,excerpt,author,publisher_name,publisher_domain,publisher_logo_url,region_scope,category,india_impact_score,india_impact_label,ai_summary,ai_key_takeaways,ai_india_impact_analysis,ai_citations,ai_generated,ai_model,published_at,collected_at&region_scope=eq.india&order=published_at.desc&limit=36'
        );
        if (dbRes.ok) {
          dbRows = (await dbRes.json()) as Array<Record<string, unknown>>;
        }
      } catch {
        dbRows = [];
      }
    }

    const { articles, todayCount } = await fetchKarnatakaEdgeFeed(topic, limit, dbRows, fetch, env);
    const response = jsonResponse(
      {
        region: 'karnataka',
        topic,
        count: articles.length,
        todayCount,
        articles,
        cachedAt: new Date().toISOString(),
        ttlSeconds: 90,
      },
      200,
      {
        ...cors,
        'Cache-Control': 'public, s-maxage=90, stale-while-revalidate=300',
        'X-Nexis-Cache': 'MISS',
      }
    );

    if (edgeCache && ctx) {
      ctx.waitUntil(edgeCache.put(cacheKey, response.clone()));
    }
    return response;
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error(
      JSON.stringify({
        message: 'worker missing required supabase secrets',
        path: url.pathname,
      })
    );
    return jsonResponse(
      { error: 'misconfigured', message: 'Server credentials missing in Worker environment.' },
      500,
      cors
    );
  }

  // Edge-cached GET /v1/feed
  if (request.method === 'GET' && url.pathname === '/v1/feed') {
    const scope = url.searchParams.get('scope');
    const category = url.searchParams.get('category');
    const limit = Math.min(
      Math.max(Number.parseInt(url.searchParams.get('limit') ?? '24', 10) || 24, 1),
      50
    );

    const cacheKey = new Request(url.toString(), { method: 'GET' });
    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        Object.entries(cors).forEach(([k, v]) => hitHeaders.set(k, v));
        hitHeaders.set('X-Nexis-Cache', 'HIT');
        return new Response(cached.body, { status: cached.status, headers: hitHeaders });
      }
    }

    const params = new URLSearchParams({
      select:
        'id,source_id,cluster_id,canonical_url,title,excerpt,author,publisher_name,publisher_domain,publisher_logo_url,region_scope,category,india_impact_score,india_impact_label,ai_summary,ai_key_takeaways,ai_india_impact_analysis,ai_citations,ai_generated,ai_model,published_at,collected_at',
      order: 'published_at.desc',
      limit: String(limit),
    });

    if (scope && VALID_SCOPES.has(scope)) {
      params.set('region_scope', `eq.${scope}`);
    }
    if (category && category !== 'All') {
      params.set('category', `eq.${category}`);
    }

    const upstream = await fetchSupabaseRest(env, `articles?${params.toString()}`);
    if (!upstream.ok) {
      console.error(
        JSON.stringify({
          message: 'supabase feed fetch failed',
          status: upstream.status,
          path: url.pathname,
        })
      );
      return jsonResponse(
        { error: 'upstream_error', message: 'Failed to fetch feed metadata from Supabase.' },
        502,
        cors
      );
    }

    const articles = await upstream.json();
    const response = jsonResponse(
      {
        articles,
        cachedAt: new Date().toISOString(),
        ttlSeconds: cacheTtl,
      },
      200,
      {
        ...cors,
        'Cache-Control': `public, s-maxage=${cacheTtl}, stale-while-revalidate=300`,
        'X-Nexis-Cache': 'MISS',
      }
    );

    if (edgeCache && ctx) {
      ctx.waitUntil(edgeCache.put(cacheKey, response.clone()));
    }
    return response;
  }

  // Edge-cached GET /v1/clusters
  if (request.method === 'GET' && url.pathname === '/v1/clusters') {
    const cacheKey = new Request(url.toString(), { method: 'GET' });
    if (edgeCache) {
      const cached = await edgeCache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        Object.entries(cors).forEach(([k, v]) => hitHeaders.set(k, v));
        hitHeaders.set('X-Nexis-Cache', 'HIT');
        return new Response(cached.body, { status: cached.status, headers: hitHeaders });
      }
    }

    const upstream = await fetchSupabaseRest(
      env,
      'story_clusters?select=*&order=last_updated_at.desc&limit=12'
    );
    if (!upstream.ok) {
      return jsonResponse(
        { error: 'upstream_error', message: 'Failed to load story clusters.' },
        502,
        cors
      );
    }

    const clusters = await upstream.json();
    const response = jsonResponse({ clusters }, 200, {
      ...cors,
      'Cache-Control': `public, s-maxage=${cacheTtl}, stale-while-revalidate=300`,
      'X-Nexis-Cache': 'MISS',
    });

    if (edgeCache && ctx) {
      ctx.waitUntil(edgeCache.put(cacheKey, response.clone()));
    }
    return response;
  }

  // Semantic + Live Cross-Provider Search POST /v1/search
  if (request.method === 'POST' && url.pathname === '/v1/search') {
    let body: SearchRequestBody;
    try {
      body = (await request.json()) as SearchRequestBody;
    } catch {
      return jsonResponse({ error: 'invalid_json', message: 'Invalid JSON request body.' }, 400, cors);
    }

    const query = (body.query ?? '').trim();
    if (!query || query.length > 300) {
      return jsonResponse(
        { error: 'validation_error', message: 'Provide a search query between 1 and 300 characters.' },
        400,
        cors
      );
    }

    const filterScope = body.scope && VALID_SCOPES.has(body.scope) ? body.scope : null;
    const filterCategory = body.category && body.category !== 'All' ? body.category : null;
    const matchCount = Math.min(Math.max(body.limit ?? 12, 1), 30);

    const embeddingPromise = createQueryEmbedding(env, query);
    const liveSearchPromise = searchLiveEdgeProviders({
      query,
      env,
      scope: filterScope,
      category: filterCategory,
      limit: matchCount,
    });

    const embedding = await embeddingPromise;
    let mode: 'pgvector' | 'postgres_fts' = 'postgres_fts';
    let dbResults: Array<Record<string, unknown>> = [];

    if (embedding && embedding.length === 1536) {
      const vecRes = await fetchSupabaseRest(env, 'rpc/match_articles', {
        method: 'POST',
        body: JSON.stringify({
          query_embedding: `[${embedding.join(',')}]`,
          match_threshold: 0.25,
          match_count: matchCount,
          filter_scope: filterScope,
          filter_category: filterCategory,
        }),
      });
      if (vecRes.ok) {
        const rows = (await vecRes.json()) as Array<Record<string, unknown>>;
        if (rows.length > 0) {
          dbResults = rows;
          mode = 'pgvector';
        }
      }
    }

    if (dbResults.length === 0) {
      const ftsRes = await fetchSupabaseRest(env, 'rpc/search_articles_fts', {
        method: 'POST',
        body: JSON.stringify({
          search_query: query,
          match_count: matchCount,
          filter_scope: filterScope,
          filter_category: filterCategory,
        }),
      });
      if (!ftsRes.ok) {
        return jsonResponse({ error: 'search_failed', message: 'Search query failed upstream.' }, 502, cors);
      }
      dbResults = (await ftsRes.json()) as Array<Record<string, unknown>>;
    }

    const liveRows = await liveSearchPromise;
    const seenUrls = new Set<string>(
      dbResults.map((r) => String(r.canonical_url ?? '').toLowerCase()).filter(Boolean)
    );
    const seenTitles = new Set<string>(
      dbResults.map((r) => String(r.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()).filter(Boolean)
    );
    const mergedResults = [...dbResults];
    for (const live of liveRows) {
      if (mergedResults.length >= matchCount) break;
      const u = String(live.canonical_url ?? '').toLowerCase();
      const t = String(live.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (!u || seenUrls.has(u) || seenTitles.has(t)) continue;
      seenUrls.add(u);
      seenTitles.add(t);
      mergedResults.push(live);
    }

    return jsonResponse(
      {
        mode,
        dbCount: dbResults.length,
        liveCount: mergedResults.length - dbResults.length,
        count: mergedResults.length,
        results: mergedResults,
      },
      200,
      { ...cors, 'Cache-Control': 'no-store' }
    );
  }

  // Story Detail Context POST /v1/article-context
  if (request.method === 'POST' && url.pathname === '/v1/article-context') {
    let body: ArticleContextRequestBody;
    try {
      body = (await request.json()) as ArticleContextRequestBody;
    } catch {
      return jsonResponse({ error: 'invalid_json', message: 'Invalid JSON request body.' }, 400, cors);
    }

    const canonicalUrl = (body.canonical_url ?? '').trim();
    const title = (body.title ?? '').trim();
    const publishedAt = (body.published_at ?? new Date().toISOString()).trim();
    if (!canonicalUrl || !title) {
      return jsonResponse(
        { error: 'validation_error', message: 'canonical_url and title are required.' },
        400,
        cors
      );
    }

    let dbPastRows: Array<Record<string, unknown>> = [];
    let resolvedClusterId: string | null = (body as { cluster_id?: string | null }).cluster_id ?? null;
    try {
      const strictToks = extractStrictEdgeTokens(title);
      const ilikeFilters = strictToks
        .slice(0, 3)
        .map((tok) => `title.ilike.*${tok.replace(/[^a-z0-9-]/gi, '')}*`)
        .filter((f) => f.length > 14);

      const recentPromise = fetchSupabaseRest(
        env,
        `articles?select=id,cluster_id,canonical_url,title,excerpt,publisher_name,published_at,ai_summary&published_at=lt.${encodeURIComponent(publishedAt)}&order=published_at.desc&limit=80`
      );
      const keywordPromise =
        ilikeFilters.length > 0
          ? fetchSupabaseRest(
              env,
              `articles?select=id,cluster_id,canonical_url,title,excerpt,publisher_name,published_at,ai_summary&published_at=lt.${encodeURIComponent(publishedAt)}&or=(${encodeURIComponent(ilikeFilters.join(','))})&order=published_at.desc&limit=30`
            )
          : Promise.resolve(null);
      const selfLookupPromise = fetchSupabaseRest(
        env,
        `articles?select=cluster_id&canonical_url=eq.${encodeURIComponent(canonicalUrl)}&limit=1`
      );

      const [recentRes, keywordRes, selfRes] = await Promise.all([
        recentPromise,
        keywordPromise,
        selfLookupPromise,
      ]);
      const seenDbIds = new Set<string>();
      const pushRow = (r: Record<string, unknown>) => {
        const key = String(r.canonical_url ?? r.id ?? '');
        if (key && !seenDbIds.has(key)) {
          seenDbIds.add(key);
          dbPastRows.push(r);
        }
      };

      if (selfRes.ok) {
        const selfRows = (await selfRes.json()) as Array<{ cluster_id?: string | null }>;
        if (!resolvedClusterId && selfRows[0]?.cluster_id) {
          resolvedClusterId = selfRows[0].cluster_id;
        }
      }
      if (recentRes.ok) {
        ((await recentRes.json()) as Array<Record<string, unknown>>).forEach(pushRow);
      }
      if (keywordRes && keywordRes.ok) {
        ((await keywordRes.json()) as Array<Record<string, unknown>>).forEach(pushRow);
      }
      if (resolvedClusterId) {
        const clusterRes = await fetchSupabaseRest(
          env,
          `articles?select=id,cluster_id,canonical_url,title,excerpt,publisher_name,published_at,ai_summary&cluster_id=eq.${encodeURIComponent(resolvedClusterId)}&published_at=lt.${encodeURIComponent(publishedAt)}&order=published_at.desc&limit=12`
        );
        if (clusterRes.ok) {
          ((await clusterRes.json()) as Array<Record<string, unknown>>).forEach(pushRow);
        }
      }
    } catch {
      // Non-fatal: live RSS past search & Wikipedia still run inside fetchEdgeArticleContext
    }

    const contextPayload = await fetchEdgeArticleContext({
      article: {
        id: body.id,
        cluster_id: resolvedClusterId,
        canonical_url: canonicalUrl,
        publisher_domain: body.publisher_domain,
        title,
        excerpt: body.excerpt,
        publisher_name: body.publisher_name,
        published_at: publishedAt,
        ai_summary: body.ai_summary,
      },
      env,
      dbPastRows,
    });

    return jsonResponse(contextPayload, 200, { ...cors, 'Cache-Control': 'no-store' });
  }

  // Authenticated On-Demand Cron Ingestion Trigger POST /v1/ingest
  if (request.method === 'POST' && url.pathname === '/v1/ingest') {
    const authHeader = request.headers.get('Authorization') ?? '';
    const authorized = await verifyBearerSecret(authHeader, env.CACHE_PURGE_SECRET);
    if (!authorized) {
      return jsonResponse({ error: 'unauthorized', message: 'Invalid ingest credential.' }, 401, cors);
    }

    const summary = await runScheduledIngestion({
      SUPABASE_URL: env.SUPABASE_URL,
      SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
      AI_GATEWAY_URL: env.AI_GATEWAY_URL,
      AI_GATEWAY_API_KEY: env.AI_GATEWAY_API_KEY,
      EMBEDDING_MODEL: env.EMBEDDING_MODEL,
      NEWSDATA_API_KEY: env.NEWSDATA_API_KEY,
      GNEWS_API_KEY: env.GNEWS_API_KEY,
      SERPAPI_API_KEY: env.SERPAPI_API_KEY,
      APIFY_API_KEY: env.APIFY_API_KEY,
      APIFY_ACTOR_ID: env.APIFY_ACTOR_ID,
    });
    if (edgeCache) {
      const purgeTargets = [
        `${url.origin}/v1/feed`,
        `${url.origin}/v1/feed?scope=india`,
        `${url.origin}/v1/feed?scope=global_india_impact`,
        `${url.origin}/v1/karnataka`,
        `${url.origin}/v1/clusters`,
      ];
      await Promise.all(purgeTargets.map((t) => edgeCache.delete(new Request(t, { method: 'GET' }))));
    }

    console.log(JSON.stringify({ message: 'manual edge ingestion complete', ...summary }));
    return jsonResponse(summary, 200, { ...cors, 'Cache-Control': 'no-store' });
  }

  // Authenticated Cache Purge POST /v1/cache/purge
  if (request.method === 'POST' && url.pathname === '/v1/cache/purge') {
    const authHeader = request.headers.get('Authorization') ?? '';
    const authorized = await verifyBearerSecret(authHeader, env.CACHE_PURGE_SECRET);
    if (!authorized) {
      return jsonResponse({ error: 'unauthorized', message: 'Invalid cache purge credential.' }, 401, cors);
    }

    const targets = [
      `${url.origin}/v1/feed`,
      `${url.origin}/v1/feed?scope=india`,
      `${url.origin}/v1/feed?scope=global_india_impact`,
      `${url.origin}/v1/karnataka`,
      `${url.origin}/v1/clusters`,
    ];

    if (edgeCache) {
      await Promise.all(targets.map((target) => edgeCache.delete(new Request(target, { method: 'GET' }))));
    }

    console.log(JSON.stringify({ message: 'purged edge cache', targetsCount: targets.length }));
    return jsonResponse({ purged: targets, timestamp: new Date().toISOString() }, 200, cors);
  }

  return jsonResponse({ error: 'not_found', message: `Route ${url.pathname} not found.` }, 404, cors);
}

const worker = {
  async fetch(request: Request, env: NexisEnv, ctx: ExecutionContext): Promise<Response> {
    try {
      return await handleRequest(request, env, ctx);
    } catch (error) {
      console.error(
        JSON.stringify({
          message: 'unhandled worker error',
          path: new URL(request.url).pathname,
          error: error instanceof Error ? error.message : String(error),
        })
      );
      return jsonResponse({ error: 'internal_error', message: 'Internal server error' }, 500);
    }
  },

  async scheduled(_controller: ScheduledController, env: NexisEnv, ctx: ExecutionContext): Promise<void> {
    const task = async () => {
      if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
        console.error(JSON.stringify({ message: 'cron skipped: missing supabase secrets' }));
        return;
      }

      const summary = await runScheduledIngestion({
        SUPABASE_URL: env.SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
        AI_GATEWAY_URL: env.AI_GATEWAY_URL,
        AI_GATEWAY_API_KEY: env.AI_GATEWAY_API_KEY,
        EMBEDDING_MODEL: env.EMBEDDING_MODEL,
        NEWSDATA_API_KEY: env.NEWSDATA_API_KEY,
        GNEWS_API_KEY: env.GNEWS_API_KEY,
        SERPAPI_API_KEY: env.SERPAPI_API_KEY,
        APIFY_API_KEY: env.APIFY_API_KEY,
        APIFY_ACTOR_ID: env.APIFY_ACTOR_ID,
      });
      console.log(JSON.stringify({ message: 'scheduled edge cron completed', ...summary }));
    };

    ctx.waitUntil(task());
  },
};

export default worker;
