import { XMLParser } from 'fast-xml-parser';

export interface WorkerSupabaseEnv {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  AI_GATEWAY_URL?: string;
  AI_GATEWAY_API_KEY?: string;
  EMBEDDING_MODEL?: string;
  NEWSDATA_API_KEY?: string;
  GNEWS_API_KEY?: string;
  SERPAPI_API_KEY?: string;
  APIFY_API_KEY?: string;
  APIFY_ACTOR_ID?: string;
}

export interface EdgeFeedSpec {
  slug: string;
  sourceSlug: string;
  publisherName: string;
  url: string;
  regionFocus: 'india' | 'global';
  categoryDefault: string;
  maxItems: number;
  allowAllItems?: boolean;
}

export const EDGE_INGEST_FEEDS: ReadonlyArray<EdgeFeedSpec> = [
  {
    slug: 'google-india-national',
    sourceSlug: 'google-news-india',
    publisherName: 'Google News India',
    url: 'https://news.google.com/rss/headlines/section/TOPIC/NATION.en_in?hl=en-IN&gl=IN&ceid=IN:en',
    regionFocus: 'india',
    categoryDefault: 'Policy',
    maxItems: 5,
    allowAllItems: true,
  },
  {
    slug: 'google-geopolitics',
    sourceSlug: 'google-news-india',
    publisherName: 'Google News World',
    url: 'https://news.google.com/rss/headlines/section/TOPIC/WORLD.en_in?hl=en-IN&gl=IN&ceid=IN:en',
    regionFocus: 'global',
    categoryDefault: 'Geopolitics',
    maxItems: 4,
  },
  {
    slug: 'google-technology',
    sourceSlug: 'google-news-india',
    publisherName: 'Google News Tech',
    url: 'https://news.google.com/rss/headlines/section/TOPIC/TECHNOLOGY.en_in?hl=en-IN&gl=IN&ceid=IN:en',
    regionFocus: 'india',
    categoryDefault: 'Tech & AI',
    maxItems: 4,
    allowAllItems: true,
  },
  {
    slug: 'google-business-markets',
    sourceSlug: 'google-news-india',
    publisherName: 'Google News Business',
    url: 'https://news.google.com/rss/headlines/section/TOPIC/BUSINESS.en_in?hl=en-IN&gl=IN&ceid=IN:en',
    regionFocus: 'india',
    categoryDefault: 'Markets',
    maxItems: 4,
    allowAllItems: true,
  },
  {
    slug: 'google-karnataka-live',
    sourceSlug: 'google-news-india',
    publisherName: 'Google News Karnataka',
    url: 'https://news.google.com/rss/search?q=Karnataka+when:2d&hl=en-IN&gl=IN&ceid=IN:en',
    regionFocus: 'india',
    categoryDefault: 'Policy',
    maxItems: 5,
    allowAllItems: true,
  },
  {
    slug: 'the-hindu-national',
    sourceSlug: 'the-hindu-national',
    publisherName: 'The Hindu',
    url: 'https://www.thehindu.com/news/national/feeder/default.rss',
    regionFocus: 'india',
    categoryDefault: 'Policy',
    maxItems: 5,
    allowAllItems: true,
  },
  {
    slug: 'times-of-india',
    sourceSlug: 'times-of-india',
    publisherName: 'The Times of India',
    url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',
    regionFocus: 'india',
    categoryDefault: 'Policy',
    maxItems: 5,
    allowAllItems: true,
  },
  {
    slug: 'indian-express-india',
    sourceSlug: 'indian-express-india',
    publisherName: 'The Indian Express',
    url: 'https://indianexpress.com/section/india/feed/',
    regionFocus: 'india',
    categoryDefault: 'Policy',
    maxItems: 5,
    allowAllItems: true,
  },
];

export interface WorkerArticlePayload {
  source_id: string | null;
  canonical_url: string;
  title: string;
  excerpt: string;
  author: null;
  publisher_name: string;
  publisher_domain: string;
  region_scope: 'india' | 'global_india_impact';
  category: string;
  india_impact_score: number;
  india_impact_label: string;
  ai_summary: string;
  ai_key_takeaways: string[];
  ai_india_impact_analysis: string;
  ai_citations: Array<{ publisher: string; url: string }>;
  ai_generated: boolean;
  ai_model: string;
  published_at: string;
  collected_at: string;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  trimValues: true,
  processEntities: true,
  isArray: (tagName) =>
    tagName === 'item' || tagName === 'entry' || tagName === 'category',
});

const INDIA_TERMS =
  /\b(india|indian|new delhi|delhi|mumbai|bengaluru|bangalore|karnataka|chennai|hyderabad|kolkata|rbi|sebi|upi|rupee|nifty|sensex|isro|niti aayog|tamil nadu|maharashtra|gujarat|kerala|mysuru|ballari)\b/i;
const GLOBAL_IMPACT_TERMS =
  /\b(tariff|sanction|semiconductor|nvidia|micron|ai|oil|opec|crude|shipping|red sea|china|us|rate|fed|export|trade|chip|chips|ukraine|russia|iran)\b/i;
const INDIAN_DOMAINS =
  /(thehindu|livemint|indianexpress|economictimes|ndtv|hindustantimes|business-standard|moneycontrol|financialexpress|timesofindia|deccanherald|\.in$)/i;

const KARNATAKA_REGION_REGEX =
  /\b(karnataka|k['’]?taka|bengaluru|bangalore|mysuru|mysore|hubballi|dharwad|mangaluru|mangalore|ballari|bellary|belagavi|kalaburagi|shivamogga|tumakuru|udupi|kodagu|koppal|gangawati|gangavati|kampli|raichur|bidar|rcb|royal challengers|ksca|chinnaswamy|vidhana soudha|bbmp|kspcb|bescom|namma metro|mekedatu|siddaramaiah|shivakumar|priyank kharge|vijayendra|kumaraswamy|yathindra)\b/i;
const KARNATAKA_CRICKET_REGEX =
  /\b(cricket|rcb|royal challengers|ranji|vijay hazare|ksca|chinnaswamy|bcci|ipl|wicket|innings|trophy|cricbuzz|cricinfo|under-15s)\b/i;
const KARNATAKA_POLITICS_REGEX =
  /\b(cm|chief minister|congress|bjp|jd\(s\)|jds|mla|mlc|assembly|legislature|vidhana soudha|cabinet|election|poll|delimitation|quota|bill|caste|siddaramaiah|shivakumar|priyank|kharge|vijayendra|kumaraswamy|yathindra|govt|government|panchayat|political|minister)\b/i;
const KARNATAKA_CIVIC_REGEX =
  /\b(rain|weather|fog|imd|traffic|metro|bbmp|bescom|water|lake|elephant|tusker|forest|road|highway|accident|police|crime|heat|flood|drought|mekedatu|aqi|pollution)\b/i;

export type KarnatakaEdgeTopic = 'all' | 'politics' | 'cricket' | 'civic' | 'business_tech';

export function cleanXmlText(raw: unknown): string {
  if (raw == null) return '';
  let text = '';
  if (typeof raw === 'string' || typeof raw === 'number') {
    text = String(raw);
  } else if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (typeof obj['#text'] === 'string' || typeof obj['#text'] === 'number') {
      text = String(obj['#text']);
    }
  }
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&apos;|&rsquo;|&lsquo;|&#39;/g, "'")
    .replace(/&mdash;|&ndash;/g, '—')
    .replace(/&hellip;/g, '...')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeShortExcerpt(text: string, maxLen = 300): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

function parseIsoTimestamp(raw: unknown, fallbackIso: string): string {
  const text = cleanXmlText(raw);
  if (!text) return fallbackIso;
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? fallbackIso : new Date(ms).toISOString();
}

function extractDomainSafe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'unknown';
  }
}

function mapCategoryFromTextAndTags(
  title: string,
  excerpt: string,
  tags: string[],
  defaultCategory: string
): string {
  const combined = `${title} ${excerpt} ${tags.join(' ')}`;
  if (/\b(chip|chips|ai|semicon|semiconductor|nvidia|telecom|software|tech|cyber|robotics)\b/i.test(combined)) {
    return 'Tech & AI';
  }
  if (/\b(bitcoin|crypto|market|markets|stock|stocks|shares|gold|nifty|sensex|investors|etf|rbi rate)\b/i.test(combined)) {
    return 'Markets';
  }
  if (/\b(economy|economic|rbi|inflation|trade|tariff|rupee|ceta|fta|export|gdp|adb|loan)\b/i.test(combined)) {
    return 'Economy';
  }
  if (/\b(defence|defense|army|military|navy|coast guard|missile|pentagon|security forces)\b/i.test(combined)) {
    return 'Defence';
  }
  if (/\b(policy|parliament|election|voter|minister|govt|government|regulation|sebi|court|assembly)\b/i.test(combined)) {
    return 'Policy';
  }
  if (/\b(ukraine|russia|us|china|israel|iran|sanction|geopolitic|bilateral)\b/i.test(combined)) {
    return 'Geopolitics';
  }
  return defaultCategory || 'Policy';
}

function unwrapLinkAndDomain(
  rawLinkObj: unknown,
  rawSourceObj: unknown,
  fallbackPublisher: string
): { canonicalUrl: string; publisherName: string; publisherDomain: string } | null {
  let rawLink = '';
  if (typeof rawLinkObj === 'string') {
    rawLink = rawLinkObj.trim();
  } else if (Array.isArray(rawLinkObj) && rawLinkObj.length > 0) {
    const first = rawLinkObj[0] as Record<string, unknown> | string;
    rawLink =
      typeof first === 'string'
        ? first.trim()
        : String((first?.['@_href'] as string | undefined) ?? first?.['#text'] ?? '').trim();
  } else if (typeof rawLinkObj === 'object' && rawLinkObj !== null) {
    const obj = rawLinkObj as Record<string, unknown>;
    rawLink = String((obj['@_href'] as string | undefined) ?? obj['#text'] ?? '').trim();
  }

  rawLink = cleanXmlText(rawLink);
  if (!rawLink) return null;

  let canonicalUrl = rawLink;
  try {
    const u = new URL(rawLink);
    const inner = u.searchParams.get('url');
    if (u.hostname.includes('bing.com') && inner && inner.startsWith('http')) {
      canonicalUrl = inner;
    }
  } catch {
    return null;
  }

  let publisherName = fallbackPublisher;
  let publisherDomain = '';
  if (typeof rawSourceObj === 'string') {
    publisherName = cleanXmlText(rawSourceObj) || publisherName;
  } else if (typeof rawSourceObj === 'object' && rawSourceObj !== null) {
    const src = rawSourceObj as Record<string, unknown>;
    const srcName = cleanXmlText(src['#text']);
    if (srcName) publisherName = srcName;
    const srcUrl = typeof src['@_url'] === 'string' ? src['@_url'] : '';
    if (srcUrl) {
      publisherDomain = extractDomainSafe(srcUrl);
    }
  }

  if (!publisherDomain || publisherDomain === 'unknown') {
    publisherDomain = extractDomainSafe(canonicalUrl);
  }

  return { canonicalUrl, publisherName, publisherDomain };
}

function buildMetadataBrief(
  title: string,
  excerpt: string,
  publisherName: string,
  regionScope: 'india' | 'global_india_impact',
  category: string
): {
  ai_summary: string;
  ai_key_takeaways: string[];
  ai_india_impact_analysis: string;
  india_impact_score: number;
  india_impact_label: string;
} {
  const hasRichExcerpt = excerpt.toLowerCase() !== title.toLowerCase() && excerpt.length > title.length + 14;
  const ai_summary = hasRichExcerpt
    ? `${publisherName} reports: ${excerpt}`
    : `${publisherName} reported on this ${category.toLowerCase()} development (${regionScope === 'india' ? 'India domestic focus' : 'global Watchlist with India relevance'}).`;

  const takeaways = hasRichExcerpt
    ? [sanitizeShortExcerpt(excerpt, 180), `Source: ${publisherName} (${category}).`]
    : [`Source: ${publisherName} (${category} · ${regionScope === 'india' ? 'India First' : 'Global → India Impact'}).`];

  const impactAnalysis = hasRichExcerpt
    ? `${publisherName}: ${sanitizeShortExcerpt(excerpt, 200)}`
    : `${publisherName} filed a ${category.toLowerCase()} update monitored by Nexis Edge.`;

  return {
    ai_summary,
    ai_key_takeaways: takeaways,
    ai_india_impact_analysis: impactAnalysis,
    india_impact_score: regionScope === 'india' ? 78 : 72,
    india_impact_label: regionScope === 'india' ? 'Direct Coverage' : 'Watchlist',
  };
}

export function buildWorkerArticlePayload(input: {
  canonicalUrl: string;
  rawTitle: string;
  rawExcerpt?: string;
  publishedAtRaw?: unknown;
  publisherName: string;
  publisherDomain?: string;
  tags?: string[];
  categoryDefault: string;
  regionFocus: 'india' | 'global';
  allowAllItems: boolean;
  sourceId: string | null;
  collectedAtIso: string;
  aiModel?: string;
}): WorkerArticlePayload | null {
  const canonicalUrl = input.canonicalUrl.trim();
  if (!canonicalUrl || !canonicalUrl.startsWith('http')) return null;

  const cleanPublisher = cleanXmlText(input.publisherName) || extractDomainSafe(canonicalUrl);
  const publisherDomain =
    input.publisherDomain && input.publisherDomain !== 'unknown'
      ? input.publisherDomain
      : extractDomainSafe(canonicalUrl);

  let title = cleanXmlText(input.rawTitle);
  if (!title) return null;
  const pubSuffix = ` - ${cleanPublisher}`;
  if (title.toLowerCase().endsWith(pubSuffix.toLowerCase())) {
    title = title.slice(0, -pubSuffix.length).trim();
  }

  const decodedDesc = cleanXmlText(input.rawExcerpt ?? '');
  const isEchoOnly =
    !decodedDesc ||
    decodedDesc.toLowerCase().startsWith(title.toLowerCase()) ||
    decodedDesc.toLowerCase() === `${title} ${cleanPublisher}`.toLowerCase();

  const excerpt = sanitizeShortExcerpt(isEchoOnly ? title : decodedDesc, 300);
  const textSample = `${title} ${excerpt}`;
  const isIndia =
    input.regionFocus === 'india' ||
    INDIA_TERMS.test(textSample) ||
    INDIAN_DOMAINS.test(publisherDomain);
  const hasGlobalImpact = !isIndia && GLOBAL_IMPACT_TERMS.test(textSample);

  if (!input.allowAllItems && !isIndia && !hasGlobalImpact) {
    return null;
  }

  const region_scope: 'india' | 'global_india_impact' = isIndia ? 'india' : 'global_india_impact';
  const category = mapCategoryFromTextAndTags(
    title,
    excerpt,
    input.tags ?? [],
    input.categoryDefault
  );
  const brief = buildMetadataBrief(title, excerpt, cleanPublisher, region_scope, category);

  return {
    source_id: input.sourceId,
    canonical_url: canonicalUrl,
    title,
    excerpt,
    author: null,
    publisher_name: cleanPublisher,
    publisher_domain: publisherDomain,
    region_scope,
    category,
    india_impact_score: brief.india_impact_score,
    india_impact_label: brief.india_impact_label,
    ai_summary: brief.ai_summary,
    ai_key_takeaways: brief.ai_key_takeaways,
    ai_india_impact_analysis: brief.ai_india_impact_analysis,
    ai_citations: [{ publisher: cleanPublisher, url: canonicalUrl }],
    ai_generated: false,
    ai_model: input.aiModel ?? 'Cloudflare Edge Cron Synthesizer',
    published_at: parseIsoTimestamp(input.publishedAtRaw, input.collectedAtIso),
    collected_at: input.collectedAtIso,
  };
}

export function parseFeedItemsWithFastXml(
  xmlText: string,
  feed: EdgeFeedSpec,
  collectedAtIso: string,
  sourceId: string | null = null
): WorkerArticlePayload[] {
  if (!xmlText.trim()) return [];
  const doc = xmlParser.parse(xmlText) as Record<string, unknown>;
  const rss = doc.rss as Record<string, unknown> | undefined;
  const channel = rss?.channel as Record<string, unknown> | undefined;
  const atomFeed = doc.feed as Record<string, unknown> | undefined;

  const rawItems: Array<Record<string, unknown>> = Array.isArray(channel?.item)
    ? (channel.item as Array<Record<string, unknown>>)
    : Array.isArray(atomFeed?.entry)
    ? (atomFeed.entry as Array<Record<string, unknown>>)
    : [];

  const results: WorkerArticlePayload[] = [];
  for (const item of rawItems.slice(0, feed.maxItems)) {
    const resolved = unwrapLinkAndDomain(
      item.link,
      item.source ?? item['News:Source'],
      feed.publisherName
    );
    if (!resolved) continue;

    const rawCats = Array.isArray(item.category)
      ? item.category.map(cleanXmlText).filter(Boolean)
      : item.category
      ? [cleanXmlText(item.category)].filter(Boolean)
      : [];

    const payload = buildWorkerArticlePayload({
      canonicalUrl: resolved.canonicalUrl,
      rawTitle: String(item.title ?? ''),
      rawExcerpt: String(item.description ?? item.summary ?? ''),
      publishedAtRaw: item.pubDate ?? item.published ?? item.updated,
      publisherName: resolved.publisherName,
      publisherDomain: resolved.publisherDomain,
      tags: rawCats,
      categoryDefault: feed.categoryDefault,
      regionFocus: feed.regionFocus,
      allowAllItems: Boolean(feed.allowAllItems),
      sourceId,
      collectedAtIso,
    });
    if (payload) results.push(payload);
  }

  return results;
}

interface ApiQueryProviderSpec {
  slug: string;
  keyEnv: keyof WorkerSupabaseEnv;
  buildRequest: (
    apiKey: string,
    query: string | null,
    env: Partial<WorkerSupabaseEnv>
  ) => { url: string; init?: RequestInit; timeoutMs?: number };
  extractRows: (payload: unknown) => Array<{
    url: string;
    title: string;
    excerpt: string;
    publishedAt?: unknown;
    publisherName: string;
  }>;
}

const API_PROVIDER_SPECS: ReadonlyArray<ApiQueryProviderSpec> = [
  {
    slug: 'newsdata-india',
    keyEnv: 'NEWSDATA_API_KEY',
    buildRequest: (apiKey, query) => ({
      url: query
        ? `https://newsdata.io/api/1/latest?language=en&q=${encodeURIComponent(query)}&size=6&apikey=${encodeURIComponent(apiKey)}`
        : `https://newsdata.io/api/1/latest?country=in&language=en&size=8&apikey=${encodeURIComponent(apiKey)}`,
    }),
    extractRows: (payload) => {
      const obj = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
      const results = Array.isArray(obj.results) ? obj.results : [];
      return results.map((r: Record<string, unknown>) => ({
        url: String(r.link ?? ''),
        title: String(r.title ?? ''),
        excerpt: String(r.description ?? ''),
        publishedAt: r.pubDate,
        publisherName: String(r.source_name ?? r.source_id ?? 'NewsData'),
      }));
    },
  },
  {
    slug: 'gnews-india',
    keyEnv: 'GNEWS_API_KEY',
    buildRequest: (apiKey, query) => ({
      url: query
        ? `https://gnews.io/api/v4/search?q=${encodeURIComponent(query)}&lang=en&max=6&apikey=${encodeURIComponent(apiKey)}`
        : `https://gnews.io/api/v4/top-headlines?country=in&lang=en&max=8&apikey=${encodeURIComponent(apiKey)}`,
    }),
    extractRows: (payload) => {
      const obj = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
      const rows = Array.isArray(obj.articles) ? obj.articles : [];
      return rows.map((r: Record<string, unknown>) => {
        const src = (typeof r.source === 'object' && r.source !== null ? r.source : {}) as Record<string, unknown>;
        const desc = String(r.description ?? '').trim();
        const content = String(r.content ?? '').replace(/\.\.\.\s*\[\d+\s*chars\]\s*$/i, '').trim();
        return {
          url: String(r.url ?? ''),
          title: String(r.title ?? ''),
          excerpt: desc || content,
          publishedAt: r.publishedAt,
          publisherName: String(src.name ?? 'GNews'),
        };
      });
    },
  },
  {
    slug: 'serpapi-google-news',
    keyEnv: 'SERPAPI_API_KEY',
    buildRequest: (apiKey, query) => ({
      url: `https://serpapi.com/search.json?engine=google_news&q=${encodeURIComponent(query ?? 'India policy economy semiconductor')}&gl=in&hl=en&api_key=${encodeURIComponent(apiKey)}`,
    }),
    extractRows: (payload) => {
      const obj = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
      const rows = Array.isArray(obj.news_results) ? obj.news_results : [];
      return rows.slice(0, 8).map((r: Record<string, unknown>) => {
        const src = (typeof r.source === 'object' && r.source !== null ? r.source : {}) as Record<string, unknown>;
        return {
          url: String(r.link ?? ''),
          title: String(r.title ?? ''),
          excerpt: String(r.snippet ?? ''),
          publishedAt: r.date,
          publisherName: String(src.name ?? 'Google News'),
        };
      });
    },
  },
  {
    slug: 'apify-google-news',
    keyEnv: 'APIFY_API_KEY',
    buildRequest: (apiKey, query, env) => {
      const actorId = (env.APIFY_ACTOR_ID || 'lhotanova~google-news-scraper').trim();
      return {
        url: `https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?clean=1&format=json`,
        init: {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            query: query ?? 'India policy economy semiconductor global trade',
            language: 'IN:en',
            maxItems: 5,
            fetchArticleDetails: true,
            fetchArticlePage: false,
          }),
        },
        timeoutMs: 12000,
      };
    },
    extractRows: (payload) => {
      const rows = Array.isArray(payload)
        ? payload
        : typeof payload === 'object' && payload !== null && Array.isArray((payload as Record<string, unknown>).items)
          ? ((payload as Record<string, unknown>).items as unknown[])
          : [];
      return (rows as Array<Record<string, unknown>>).slice(0, 6).map((r) => {
        const src = typeof r.source === 'object' && r.source !== null ? (r.source as Record<string, unknown>) : null;
        return {
          url: String(r.link ?? r.url ?? ''),
          title: String(r.title ?? ''),
          excerpt: String(r.snippet ?? r.description ?? r.title ?? ''),
          publishedAt: r.pubDate ?? r.publishedAt ?? r.date,
          publisherName: src
            ? String(src.title ?? src.name ?? 'Apify News')
            : typeof r.source === 'string'
              ? r.source
              : 'Apify News',
        };
      });
    },
  },
];

export async function fetchApiProviderArticles(options: {
  env: Partial<WorkerSupabaseEnv>;
  query?: string | null;
  collectedAtIso?: string;
  sourceIdBySlug?: Map<string, string>;
  includeApify?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{
  items: WorkerArticlePayload[];
  attempted: number;
  succeeded: number;
  syncedSlugs: string[];
}> {
  const {
    env,
    query = null,
    collectedAtIso = new Date().toISOString(),
    sourceIdBySlug = new Map<string, string>(),
    includeApify = false,
    fetchImpl = fetch,
  } = options;

  const activeSpecs = API_PROVIDER_SPECS.filter((spec) => {
    if (!includeApify && spec.slug === 'apify-google-news') return false;
    const rawKey = env[spec.keyEnv];
    return typeof rawKey === 'string' && rawKey.trim().length > 0;
  });

  if (activeSpecs.length === 0) {
    return { items: [], attempted: 0, succeeded: 0, syncedSlugs: [] };
  }

  const results = await Promise.all(
    activeSpecs.map(async (spec) => {
      const apiKey = String(env[spec.keyEnv]).trim();
      const req = spec.buildRequest(apiKey, query, env);
      try {
        const res = await fetchImpl(req.url, {
          ...(req.init ?? {}),
          headers: {
            Accept: 'application/json',
            'User-Agent': 'NexisNewsEdgeWorker/1.0',
            ...(req.init?.headers ?? {}),
          },
          signal: AbortSignal.timeout(req.timeoutMs ?? 6000),
        });
        if (!res.ok) return { ok: false, slug: spec.slug, items: [] as WorkerArticlePayload[] };
        const json = await res.json();
        const rawRows = spec.extractRows(json);
        const sid = sourceIdBySlug.get(spec.slug) ?? null;
        const normalized = rawRows
          .map((row) =>
            buildWorkerArticlePayload({
              canonicalUrl: row.url,
              rawTitle: row.title,
              rawExcerpt: row.excerpt,
              publishedAtRaw: row.publishedAt,
              publisherName: row.publisherName,
              categoryDefault: 'Policy',
              regionFocus: 'india',
              allowAllItems: true,
              sourceId: sid,
              collectedAtIso,
              aiModel: `Nexis Edge (${spec.slug})`,
            })
          )
          .filter((x): x is WorkerArticlePayload => x !== null);
        return { ok: true, slug: spec.slug, items: normalized };
      } catch {
        return { ok: false, slug: spec.slug, items: [] as WorkerArticlePayload[] };
      }
    })
  );

  const items: WorkerArticlePayload[] = [];
  const syncedSlugs: string[] = [];
  let succeeded = 0;
  for (const r of results) {
    if (r.ok) {
      succeeded += 1;
      syncedSlugs.push(r.slug);
      items.push(...r.items);
    }
  }
  return { items, attempted: activeSpecs.length, succeeded, syncedSlugs };
}

export function buildSupabaseHeaders(serviceKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
  };
  if (serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

export async function runScheduledIngestion(
  env: WorkerSupabaseEnv,
  fetchImpl: typeof fetch = fetch
): Promise<{
  pipeline: string;
  collectedAt: string;
  feedsAttempted: number;
  feedsSucceeded: number;
  apiAttempted: number;
  apiSucceeded: number;
  fetchedCount: number;
  upsertedCount: number;
  embeddedCount: number;
}> {
  const startedAt = new Date().toISOString();
  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  const sbHeaders = buildSupabaseHeaders(env.SUPABASE_SERVICE_ROLE_KEY);

  const sourceIdBySlug = new Map<string, string>();
  try {
    const srcRes = await fetchImpl(`${baseUrl}/rest/v1/sources?select=id,slug`, {
      headers: sbHeaders,
    });
    if (srcRes.ok) {
      const rows = (await srcRes.json()) as Array<{ id?: string; slug?: string }>;
      for (const row of rows) {
        if (row.slug && row.id) sourceIdBySlug.set(row.slug, row.id);
      }
    }
  } catch {
    // Non-fatal: articles can still upsert with source_id = null
  }

  const [feedResults, apiResult] = await Promise.all([
    Promise.all(
      EDGE_INGEST_FEEDS.map(async (feed) => {
        try {
          const res = await fetchImpl(feed.url, {
            headers: { 'User-Agent': 'NexisNewsEdgeCron/1.0' },
            signal: AbortSignal.timeout(7000),
          });
          if (!res.ok) return { ok: false, items: [] as WorkerArticlePayload[] };
          const xml = await res.text();
          const sid = sourceIdBySlug.get(feed.sourceSlug) ?? null;
          return {
            ok: true,
            items: parseFeedItemsWithFastXml(xml, feed, startedAt, sid),
          };
        } catch {
          return { ok: false, items: [] as WorkerArticlePayload[] };
        }
      })
    ),
    fetchApiProviderArticles({
      env,
      collectedAtIso: startedAt,
      sourceIdBySlug,
      includeApify: true,
      fetchImpl,
    }),
  ]);

  const feedsSucceeded = feedResults.filter((r) => r.ok).length;
  const dedupedByUrl = new Map<string, WorkerArticlePayload>();
  for (const item of apiResult.items) {
    const urlKey = item.canonical_url.toLowerCase();
    if (!dedupedByUrl.has(urlKey)) dedupedByUrl.set(urlKey, item);
  }
  for (const res of feedResults) {
    for (const item of res.items) {
      const urlKey = item.canonical_url.toLowerCase();
      if (!dedupedByUrl.has(urlKey)) dedupedByUrl.set(urlKey, item);
    }
  }

  const batch = [...dedupedByUrl.values()];
  let upsertedRows: Array<{ id: string; title: string; excerpt: string }> = [];

  if (batch.length > 0) {
    const upsertRes = await fetchImpl(
      `${baseUrl}/rest/v1/articles?on_conflict=canonical_url`,
      {
        method: 'POST',
        headers: {
          ...sbHeaders,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(batch),
      }
    );

    if (upsertRes.ok) {
      const json = (await upsertRes.json()) as Array<{
        id?: string;
        title?: string;
        excerpt?: string;
      }>;
      upsertedRows = json
        .filter((r): r is { id: string; title: string; excerpt: string } =>
          Boolean(r.id && r.title)
        )
        .slice(0, 15);
    } else {
      console.error(
        JSON.stringify({
          message: 'supabase articles upsert failed',
          status: upsertRes.status,
        })
      );
    }
  }

  let embeddedCount = 0;
  if (upsertedRows.length > 0 && env.AI_GATEWAY_API_KEY) {
    try {
      const gwBase = (env.AI_GATEWAY_URL ?? 'https://ai-gateway.vercel.sh/v1').replace(/\/$/, '');
      const model = env.EMBEDDING_MODEL ?? 'openai/text-embedding-3-small';
      const embRes = await fetchImpl(`${gwBase}/embeddings`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.AI_GATEWAY_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          input: upsertedRows.map((r) => `${r.title} — ${r.excerpt}`),
        }),
      });
      if (embRes.ok) {
        const embJson = (await embRes.json()) as {
          data?: Array<{ embedding?: number[] }>;
        };
        const rowsToInsert = upsertedRows
          .map((row, idx) => {
            const vec = embJson.data?.[idx]?.embedding;
            if (!Array.isArray(vec) || vec.length !== 1536) return null;
            return {
              article_id: row.id,
              embedding: `[${vec.join(',')}]`,
              embedding_model: model,
            };
          })
          .filter((x): x is { article_id: string; embedding: string; embedding_model: string } => x !== null);

        if (rowsToInsert.length > 0) {
          const embUpsert = await fetchImpl(
            `${baseUrl}/rest/v1/article_embeddings?on_conflict=article_id`,
            {
              method: 'POST',
              headers: {
                ...sbHeaders,
                Prefer: 'resolution=merge-duplicates',
              },
              body: JSON.stringify(rowsToInsert),
            }
          );
          if (embUpsert.ok) embeddedCount = rowsToInsert.length;
        }
      }
    } catch {
      // Embedding failure never breaks metadata cron upsert
    }
  }

  try {
    await fetchImpl(`${baseUrl}/rest/v1/ingestion_runs`, {
      method: 'POST',
      headers: sbHeaders,
      body: JSON.stringify({
        pipeline_name: 'cloudflare-cron-15m',
        provider: apiResult.succeeded > 0 ? 'apis+rss-worker' : 'rss-worker',
        fetched_count: batch.length,
        inserted_count: upsertedRows.length,
        clustered_count: 0,
        status: feedsSucceeded > 0 || apiResult.succeeded > 0 ? 'success' : 'failed',
        started_at: startedAt,
        completed_at: new Date().toISOString(),
      }),
    });
  } catch {
    // Telemetry write failure does not fail the cron summary
  }

  return {
    pipeline: 'cloudflare-cron-15m',
    collectedAt: startedAt,
    feedsAttempted: EDGE_INGEST_FEEDS.length,
    feedsSucceeded,
    apiAttempted: apiResult.attempted,
    apiSucceeded: apiResult.succeeded,
    fetchedCount: batch.length,
    upsertedCount: upsertedRows.length,
    embeddedCount,
  };
}

export async function searchLiveEdgeProviders(options: {
  query: string;
  env: Partial<WorkerSupabaseEnv>;
  scope: string | null;
  category: string | null;
  limit: number;
  fetchImpl?: typeof fetch;
}): Promise<Array<Record<string, unknown>>> {
  const { query, env, scope, category, limit, fetchImpl = fetch } = options;
  const nowIso = new Date().toISOString();

  const rssFeeds: EdgeFeedSpec[] = [
    {
      slug: 'search-google-in',
      sourceSlug: 'google-news-india',
      publisherName: 'Google News',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`,
      regionFocus: 'india',
      categoryDefault: 'Policy',
      maxItems: 8,
      allowAllItems: true,
    },
    {
      slug: 'search-bing-in',
      sourceSlug: 'bing-news-india',
      publisherName: 'Bing News',
      url: `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss&mkt=en-IN`,
      regionFocus: 'india',
      categoryDefault: 'Policy',
      maxItems: 8,
      allowAllItems: true,
    },
  ];

  const [rssBatches, apiRes] = await Promise.all([
    Promise.all(
      rssFeeds.map(async (feed) => {
        try {
          const res = await fetchImpl(feed.url, {
            headers: { 'User-Agent': 'NexisNewsEdgeSearch/1.0' },
            signal: AbortSignal.timeout(5000),
          });
          if (!res.ok) return [] as WorkerArticlePayload[];
          return parseFeedItemsWithFastXml(await res.text(), feed, nowIso, null);
        } catch {
          return [] as WorkerArticlePayload[];
        }
      })
    ),
    fetchApiProviderArticles({
      env,
      query,
      collectedAtIso: nowIso,
      includeApify: false,
      fetchImpl,
    }),
  ]);

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const combined: Array<Record<string, unknown>> = [];
  let idx = 0;

  const pushItem = (item: WorkerArticlePayload, baseSimilarity: number) => {
    if (scope && item.region_scope !== scope) return;
    if (category && category !== 'All' && item.category !== category) return;
    const urlKey = item.canonical_url.toLowerCase();
    const titleKey = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!titleKey || seenUrls.has(urlKey) || seenTitles.has(titleKey)) return;
    seenUrls.add(urlKey);
    seenTitles.add(titleKey);
    combined.push({
      id: `edge-live-${idx++}`,
      ...item,
      similarity: baseSimilarity,
    });
  };

  for (const item of apiRes.items) pushItem(item, 0.89);
  for (const batch of rssBatches) {
    for (const item of batch) pushItem(item, 0.84);
  }

  return combined.slice(0, limit);
}

const CONTEXT_STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'in', 'on', 'at', 'to', 'of', 'for', 'with', 'from',
  'by', 'is', 'are', 'was', 'were', 'as', 'be', 'after', 'before', 'over', 'into',
  'amid', 'says', 'said', 'india', 'indian', 'news', 'today', 'latest', 'live', 'report', 'update',
  'under', 'check', 'gets', 'get', 'plan', 'plans', 'turns', 'turn', 'hits', 'hit', 'take', 'takes',
  'first', 'new', 'state', 'states', 'govt', 'government', 'minister', 'market', 'markets',
  'policy', 'world', 'global', 'company', 'companies', 'year', 'years', 'month', 'week',
  'days', 'day', 'city', 'cities', 'next', 'more', 'could', 'likely', 'may', 'war', 'chest',
  'play', 'big', 'role', 'set', 'make', 'makes', 'move', 'moves', 'push', 'pushes', 'calls',
  'joins', 'reveals', 'suffers', 'show', 'shows', 'give', 'gives', 'time', 'dates',
]);

const CONTEXT_TOKEN_CANONICAL: Record<string, string> = {
  chip: 'semiconductor',
  chips: 'semiconductor',
  semicon: 'semiconductor',
  semiconductors: 'semiconductor',
  semiconductor: 'semiconductor',
  tariffs: 'tariff',
  rates: 'rate',
  startups: 'startup',
  incentives: 'incentive',
  banks: 'bank',
  banking: 'bank',
  elections: 'election',
  policies: 'policy',
  exports: 'export',
  imports: 'import',
};

function expandTokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);
  if (token === 'semiconductor') {
    variants.add('chip');
    variants.add('semicon');
  }
  if (token === 'tariff') variants.add('tariffs');
  if (token === 'startup') variants.add('startups');
  if (token === 'incentive') variants.add('incentives');
  return [...variants];
}

export function extractStrictEdgeTokens(title: string): string[] {
  const raw = title
    .toLowerCase()
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !CONTEXT_STOP_WORDS.has(w))
    .map((w) => CONTEXT_TOKEN_CANONICAL[w] ?? w);
  return [...new Set(raw)];
}

export async function fetchEdgeArticleContext(options: {
  article: {
    id?: string;
    cluster_id?: string | null;
    canonical_url: string;
    publisher_domain?: string;
    title: string;
    excerpt?: string;
    publisher_name?: string;
    published_at: string;
    ai_summary?: string | null;
  };
  env: Partial<WorkerSupabaseEnv>;
  dbPastRows: Array<Record<string, unknown>>;
  fetchImpl?: typeof fetch;
}): Promise<Record<string, unknown>> {
  const { article, dbPastRows, fetchImpl = fetch } = options;
  const tokens = extractStrictEdgeTokens(article.title);
  const strictQueryUsed = tokens.slice(0, 3).join(' ');

  let resolvedSourceUrl: string | null = null;
  let sourceSummary: string | null = null;
  const sourceHighlights: string[] = [];
  let entityContext: { title: string; description?: string; extract: string; url: string } | null = null;

  const isGoogleWrapper = article.canonical_url.includes('news.google.com');
  const pageFetchPromise = !isGoogleWrapper
    ? fetchImpl(article.canonical_url, {
        headers: { 'User-Agent': 'NexisNewsEdgeContext/1.0' },
        signal: AbortSignal.timeout(4500),
      })
        .then(async (res) => {
          resolvedSourceUrl = res.url || article.canonical_url;
          if (!res.ok) return;
          const html = (await res.text()).slice(0, 80_000);
          const metaMatch =
            html.match(/<meta[^>]+(?:name=["']description["']|property=["']og:description["'])[^>]+content=["']([^"']{40,500})["']/i) ??
            html.match(/<meta[^>]+content=["']([^"']{40,500})["'][^>]+(?:name=["']description["']|property=["']og:description["'])/i);
          if (metaMatch) {
            sourceSummary = sanitizeShortExcerpt(cleanXmlText(metaMatch[1]), 400);
          } else {
            const pMatch = html.match(/<p[^>]*>([^<]{60,500})<\/p>/i);
            if (pMatch) sourceSummary = sanitizeShortExcerpt(cleanXmlText(pMatch[1]), 400);
          }
        })
        .catch(() => {})
    : Promise.resolve();

  const liveSearchQuery = strictQueryUsed || tokens[0] || article.title.split(/\s+/).slice(0, 3).join(' ');
  const nowIso = new Date().toISOString();
  const historyFeeds: EdgeFeedSpec[] =
    liveSearchQuery.length >= 3
      ? [
          {
            slug: 'hist-google-in',
            sourceSlug: 'google-news-india',
            publisherName: 'Google News Archive',
            url: `https://news.google.com/rss/search?q=${encodeURIComponent(`${liveSearchQuery} when:1y`)}&hl=en-IN&gl=IN&ceid=IN:en`,
            regionFocus: 'india',
            categoryDefault: 'Policy',
            maxItems: 12,
            allowAllItems: true,
          },
          {
            slug: 'hist-bing-in',
            sourceSlug: 'bing-news-india',
            publisherName: 'Bing News',
            url: `https://www.bing.com/news/search?q=${encodeURIComponent(liveSearchQuery)}&format=rss&mkt=en-IN`,
            regionFocus: 'india',
            categoryDefault: 'Policy',
            maxItems: 10,
            allowAllItems: true,
          },
        ]
      : [];

  const livePastPromise = Promise.all(
    historyFeeds.map(async (feed) => {
      try {
        const res = await fetchImpl(feed.url, {
          headers: { 'User-Agent': 'NexisNewsEdgeContext/1.0' },
          signal: AbortSignal.timeout(4500),
        });
        if (!res.ok) return [] as WorkerArticlePayload[];
        return parseFeedItemsWithFastXml(await res.text(), feed, nowIso, null);
      } catch {
        return [] as WorkerArticlePayload[];
      }
    })
  );

  const entityCandidate = article.title
    .split(/[:|—-]/)[0]
    .replace(/["'“”]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .join(' ');

  const fetchWikiSummaryByTitle = async (pageTitle: string) => {
    const res = await fetchImpl(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`,
      {
        headers: { 'User-Agent': 'NexisNewsEdgeContext/1.0' },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      type?: string;
      title?: string;
      description?: string;
      extract?: string;
      content_urls?: { desktop?: { page?: string } };
    };
    if (data.type === 'disambiguation' || !data.extract) return null;
    return {
      title: data.title ?? pageTitle,
      description: data.description,
      extract: sanitizeShortExcerpt(data.extract, 320),
      url: data.content_urls?.desktop?.page ?? 'https://en.wikipedia.org',
    };
  };

  const wikiPromise = (async () => {
    try {
      if (entityCandidate.length >= 3) {
        const direct = await fetchWikiSummaryByTitle(entityCandidate);
        if (direct) {
          entityContext = direct;
          return;
        }
      }
      if (liveSearchQuery.length >= 3) {
        const searchRes = await fetchImpl(
          `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(liveSearchQuery)}&srlimit=1&format=json&origin=*`,
          {
            headers: { 'User-Agent': 'NexisNewsEdgeContext/1.0' },
            signal: AbortSignal.timeout(3500),
          }
        );
        if (searchRes.ok) {
          const searchJson = (await searchRes.json()) as {
            query?: { search?: Array<{ title?: string }> };
          };
          const matchedTitle = searchJson.query?.search?.[0]?.title;
          if (matchedTitle) {
            const searched = await fetchWikiSummaryByTitle(matchedTitle);
            if (searched) entityContext = searched;
          }
        }
      }
    } catch {
      // Optional Wikipedia background enrichment
    }
  })();

  const [, livePastBatches] = await Promise.all([pageFetchPromise, livePastPromise, wikiPromise]);

  if (sourceSummary) {
    sourceHighlights.push(sanitizeShortExcerpt(sourceSummary, 200));
  } else if (article.excerpt && article.excerpt.trim().length > 15) {
    sourceHighlights.push(sanitizeShortExcerpt(article.excerpt, 200));
  }
  sourceHighlights.push(`Original coverage via ${article.publisher_name ?? 'Publisher'}.`);

  const targetPubMs = Date.parse(article.published_at);
  const currentUrlNorm = article.canonical_url.toLowerCase().trim();
  const currentTitleNorm = article.title.toLowerCase().trim();

  const allCandidates: Array<Record<string, unknown>> = [
    ...dbPastRows,
    ...livePastBatches.flat().map((item) => ({
      canonical_url: item.canonical_url,
      title: item.title,
      excerpt: item.excerpt,
      publisher_name: item.publisher_name,
      published_at: item.published_at,
      ai_summary: item.ai_summary,
      cluster_id: null,
    })),
  ];

  const seenUrls = new Set<string>([currentUrlNorm]);
  const seenTitles = new Set<string>([currentTitleNorm]);
  const scoredPast: Array<{ row: Record<string, unknown>; score: number; pubMs: number }> = [];

  for (const row of allCandidates) {
    const rowTitle = String(row.title ?? '').trim();
    const rowUrl = String(row.canonical_url ?? '').trim();
    if (!rowTitle || !rowUrl) continue;
    const rowUrlNorm = rowUrl.toLowerCase();
    const rowTitleNorm = rowTitle.toLowerCase();
    if (seenUrls.has(rowUrlNorm) || seenTitles.has(rowTitleNorm)) continue;

    const pubMs = Date.parse(String(row.published_at ?? ''));
    if (Number.isNaN(pubMs)) continue;
    // Strictly earlier by >= 60s
    if (!Number.isNaN(targetPubMs) && pubMs >= targetPubMs - 60_000) continue;

    const sameCluster = Boolean(
      article.cluster_id && row.cluster_id && String(row.cluster_id) === String(article.cluster_id)
    );
    const candHay = `${rowTitle} ${String(row.excerpt ?? '')}`.toLowerCase();
    const candTitleToks = extractStrictEdgeTokens(rowTitle);
    const candSet = new Set(extractStrictEdgeTokens(candHay));

    const titleOverlap = tokens.filter((t) => {
      if (candTitleToks.includes(t)) return true;
      return expandTokenVariants(t).some((v) => rowTitleNorm.includes(v));
    }).length;
    const broaderOverlap = tokens.filter((t) => {
      if (candSet.has(t)) return true;
      return expandTokenVariants(t).some((v) => candHay.includes(v));
    }).length;

    const passesStrictGate =
      (sameCluster && broaderOverlap >= 1) ||
      titleOverlap >= 2 ||
      (broaderOverlap >= 2 && titleOverlap >= 1) ||
      (tokens.length <= 2 && titleOverlap >= 1);

    if (!passesStrictGate) continue;

    // Avoid duplicate re-syndication of the exact same headline unless explicitly sameCluster
    const overlapFrac =
      tokens.length > 0 && candTitleToks.length > 0
        ? candTitleToks.filter((w) => tokens.includes(w)).length /
          Math.max(tokens.length, candTitleToks.length)
        : 0;
    if (overlapFrac >= 0.85 && !sameCluster) continue;

    seenUrls.add(rowUrlNorm);
    seenTitles.add(rowTitleNorm);
    const score = (sameCluster ? 40 : 0) + titleOverlap * 25 + broaderOverlap * 8;
    scoredPast.push({ row, score, pubMs });
  }

  const relatedPast = scoredPast
    .sort((a, b) => b.score - a.score || b.pubMs - a.pubMs)
    .slice(0, 5)
    .sort((a, b) => a.pubMs - b.pubMs)
    .map((entry) => entry.row);

  const timeline = [
    ...relatedPast.map((row) => ({
      timestamp: String(row.published_at ?? article.published_at),
      title: String(row.title ?? ''),
      detail: sanitizeShortExcerpt(String(row.excerpt ?? row.ai_summary ?? row.title ?? ''), 220),
      publisher: String(row.publisher_name ?? 'Archive'),
      url: String(row.canonical_url ?? article.canonical_url),
      isCurrent: false,
    })),
    {
      timestamp: article.published_at,
      title: article.title,
      detail: sourceSummary ?? article.excerpt ?? article.title,
      publisher: article.publisher_name ?? 'Publisher',
      url: resolvedSourceUrl ?? article.canonical_url,
      isCurrent: true,
    },
  ];

  const entityDesc = entityContext
    ? ` Reference context: ${(entityContext as { title: string }).title} — ${sanitizeShortExcerpt((entityContext as { extract: string }).extract, 180)}`
    : '';

  const backgroundSummary =
    relatedPast.length > 0
      ? `Found ${relatedPast.length} earlier report(s) tracking ${strictQueryUsed || 'this development'}: ${relatedPast
          .slice(0, 3)
          .map((r) => `${String(r.publisher_name ?? 'Source')} (${String(r.title ?? '')})`)
          .join('; ')}.${entityDesc}`
      : entityContext
        ? `No earlier indexed headlines matched "${strictQueryUsed || article.title}". Background (${(entityContext as { title: string }).title}): ${(entityContext as { extract: string }).extract}`
        : `No earlier matching developments indexed for "${strictQueryUsed || article.title}". Open the canonical source link for full publisher context.`;

  return {
    strictQueryUsed,
    matchedCount: relatedPast.length,
    backgroundSummary,
    resolvedSourceUrl: resolvedSourceUrl ?? article.canonical_url,
    sourceSummary: sourceSummary ?? (article.excerpt || null),
    sourceHighlights,
    entityContext,
    timeline,
  };
}

export function classifyKarnatakaEdgeCategory(title: string, excerpt = ''): string {
  const text = `${title} ${excerpt}`;
  if (KARNATAKA_CRICKET_REGEX.test(text)) return 'Cricket & Sports';
  if (KARNATAKA_POLITICS_REGEX.test(text)) return 'Politics';
  if (KARNATAKA_CIVIC_REGEX.test(text)) return 'Civic & Weather';
  if (/\b(tech|startup|ai|semicon|semiconductor|factory|industry|investment|adb|loan|crore|infosys|wipro)\b/i.test(text)) {
    return 'Business & Tech';
  }
  return 'Politics';
}

export function isKarnatakaEdgeStory(
  title: string,
  excerpt = '',
  topic: KarnatakaEdgeTopic = 'all'
): boolean {
  const text = `${title} ${excerpt}`;
  if (!KARNATAKA_REGION_REGEX.test(text)) return false;
  if (topic === 'cricket') return KARNATAKA_CRICKET_REGEX.test(text);
  if (topic === 'politics') return KARNATAKA_POLITICS_REGEX.test(text);
  if (topic === 'civic') return KARNATAKA_CIVIC_REGEX.test(text);
  return true;
}

export async function fetchKarnatakaEdgeFeed(
  topic: KarnatakaEdgeTopic,
  limit: number,
  dbArticles: Array<Record<string, unknown>>,
  fetchImpl: typeof fetch = fetch,
  env: Partial<WorkerSupabaseEnv> = {}
): Promise<{ articles: Array<Record<string, unknown>>; todayCount: number }> {
  const nowIso = new Date().toISOString();
  const nowMs = Date.parse(nowIso);
  const queryMap: Record<KarnatakaEdgeTopic, { bing: string; google: string; api: string }> = {
    all: {
      bing: 'Karnataka news Dec 2026',
      google: 'Karnataka news when:2d',
      api: 'Karnataka Bengaluru news',
    },
    politics: {
      bing: 'Karnataka politics Dec 2026',
      google: 'Karnataka politics Siddaramaiah OR Congress OR BJP when:3d',
      api: 'Karnataka politics government assembly',
    },
    cricket: {
      bing: 'Karnataka cricket RCB Dec 2026',
      google: 'Karnataka cricket OR RCB OR KSCA OR Chinnaswamy when:7d',
      api: 'Karnataka cricket RCB KSCA',
    },
    civic: {
      bing: 'Bengaluru Karnataka civic weather Dec 2026',
      google: 'Karnataka rain OR weather OR Bengaluru traffic OR Ballari OR Mysuru when:3d',
      api: 'Bengaluru Karnataka weather metro traffic',
    },
    business_tech: {
      bing: 'Bengaluru Karnataka tech industry Dec 2026',
      google: 'Bengaluru Karnataka tech OR startup OR industry OR investment when:4d',
      api: 'Bengaluru Karnataka tech startup investment',
    },
  };

  const q = queryMap[topic];
  const feeds: EdgeFeedSpec[] = [
    {
      slug: 'ka-bing',
      sourceSlug: 'bing-news-india',
      publisherName: 'Bing News India',
      url: `https://www.bing.com/news/search?q=${encodeURIComponent(q.bing)}&format=rss&mkt=en-IN`,
      regionFocus: 'india',
      categoryDefault: 'Policy',
      maxItems: 10,
      allowAllItems: true,
    },
    {
      slug: 'ka-google',
      sourceSlug: 'google-news-india',
      publisherName: 'Google News Karnataka',
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(q.google)}&hl=en-IN&gl=IN&ceid=IN:en`,
      regionFocus: 'india',
      categoryDefault: 'Policy',
      maxItems: 10,
      allowAllItems: true,
    },
  ];

  const [liveBatches, apiRes] = await Promise.all([
    Promise.all(
      feeds.map(async (f) => {
        try {
          const res = await fetchImpl(f.url, {
            headers: { 'User-Agent': 'NexisNewsEdgeCron/1.0' },
            signal: AbortSignal.timeout(5500),
          });
          if (!res.ok) return [] as WorkerArticlePayload[];
          return parseFeedItemsWithFastXml(await res.text(), f, nowIso, null);
        } catch {
          return [] as WorkerArticlePayload[];
        }
      })
    ),
    fetchApiProviderArticles({
      env,
      query: q.api,
      collectedAtIso: nowIso,
      includeApify: false,
      fetchImpl,
    }),
  ]);

  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const merged: Array<Record<string, unknown>> = [];

  const pushIfUnique = (row: Record<string, unknown>, idx: number) => {
    const title = String(row.title ?? '');
    const excerpt = String(row.excerpt ?? '');
    const url = String(row.canonical_url ?? '');
    if (!title || !url || !isKarnatakaEdgeStory(title, excerpt, topic)) return;
    const pubMs = Date.parse(String(row.published_at ?? ''));
    if (!Number.isNaN(pubMs) && nowMs - pubMs > 21 * 86_400_000) return;

    const urlKey = url.toLowerCase();
    const titleKey = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenUrls.has(urlKey) || seenTitles.has(titleKey)) return;
    seenUrls.add(urlKey);
    seenTitles.add(titleKey);

    merged.push({
      id: row.id ?? `edge-ka-${idx}`,
      ...row,
      region_scope: 'india',
      category: classifyKarnatakaEdgeCategory(title, excerpt),
    });
  };

  let idxCounter = 0;
  for (const item of apiRes.items) {
    pushIfUnique(item as unknown as Record<string, unknown>, idxCounter++);
  }
  for (const batch of liveBatches) {
    for (const item of batch) {
      pushIfUnique(item as unknown as Record<string, unknown>, idxCounter++);
    }
  }
  for (const dbRow of dbArticles) {
    pushIfUnique(dbRow, idxCounter++);
  }

  merged.sort((a, b) => Date.parse(String(b.published_at)) - Date.parse(String(a.published_at)));
  const sliced = merged.slice(0, limit);
  const todayCount = sliced.filter((a) => {
    const ms = Date.parse(String(a.published_at ?? ''));
    return !Number.isNaN(ms) && nowMs - ms <= 24 * 3_600_000;
  }).length;

  return { articles: sliced, todayCount };
}
