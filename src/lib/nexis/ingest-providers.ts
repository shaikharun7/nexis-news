export interface IngestSourceConfig {
  id: string;
  slug: string;
  name: string;
  provider_type: 'api' | 'rss';
  provider_name: 'newsdata' | 'gnews' | 'newsapi' | 'serpapi' | 'apify' | 'rss' | string;
  feed_url: string | null;
  region_focus: 'india' | 'global' | string;
  category_default: string;
}

export interface IngestCandidate {
  source_id: string;
  canonical_url: string;
  title: string;
  excerpt: string;
  publisher_name: string;
  publisher_domain: string;
  region_scope: 'india' | 'global_india_impact';
  category: string;
  published_at: string;
  collected_at: string;
  provider_slug: string;
  provider_name: string;
}

export interface ProviderFetchResult {
  slug: string;
  provider: string;
  status: 'synced' | 'missing_key' | 'error';
  httpStatus?: number;
  fetchedCount: number;
  candidates: IngestCandidate[];
  errorMessage?: string;
}

interface RawItemInput {
  canonicalUrl: string;
  title: string;
  rawExcerpt?: string;
  rawDate?: unknown;
  publisherName?: string;
  publisherDomain?: string;
  allowAnyScope?: boolean;
  excerptMaxLen?: number;
}

const INDIA_TERMS =
  /\b(india|indian|delhi|mumbai|bengaluru|rbi|sebi|rupee|nifty|sensex|semicon|upi|kerala|gujarat|chennai|hyderabad|andhra|tamil nadu|cisf)\b/i;
const GLOBAL_IMPACT_TERMS =
  /\b(tariff|sanction|semiconductor|nvidia|micron|ai|oil|opec|crude|shipping|red sea|china|us|rate|fed|export|trade|chip|chips)\b/i;
const INDIAN_DOMAINS =
  /(thehindu|livemint|indianexpress|economictimes|ndtv|hindustantimes|business-standard|moneycontrol|financialexpress|deccanchronicle|\.in$)/i;

export function stripHtmlAndDecode(input = ''): string {
  return String(input)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&mdash;|&ndash;/g, '—')
    .replace(/&hellip;/g, '...')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clipExcerpt(text: string, maxLen = 280): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3).trimEnd()}...`;
}

export function parsePublishedIso(rawDate: unknown, fallbackIso: string): string {
  if (!rawDate) return fallbackIso;
  const text = String(rawDate).trim();
  const parsedMs = Date.parse(text);
  if (!Number.isNaN(parsedMs)) return new Date(parsedMs).toISOString();

  const relMatch = text.match(/(\d+)\s+(minute|hour|day)s?\s+ago/i);
  if (!relMatch) return fallbackIso;
  const unit = relMatch[2].toLowerCase();
  const stepMs = unit.startsWith('minute')
    ? 60_000
    : unit.startsWith('hour')
      ? 3_600_000
      : 86_400_000;
  return new Date(Date.now() - Number(relMatch[1]) * stepMs).toISOString();
}

function readRssTag(block: string, tagName: string): string {
  const match = block.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)</${tagName}>`, 'i'));
  return match ? stripHtmlAndDecode(match[1]) : '';
}

function readRssSourceMeta(block: string): { name?: string; domain?: string } {
  const match = block.match(/<source(?:\s+url=["']([^"']+)["'])?[^>]*>([\s\S]*?)<\/source>/i);
  if (!match) return {};
  const name = stripHtmlAndDecode(match[2] ?? '');
  let domain: string | undefined;
  if (match[1]) {
    try {
      domain = new URL(match[1]).hostname.replace(/^www\./, '');
    } catch {
      domain = undefined;
    }
  }
  return { name: name || undefined, domain };
}

function classifyScopeAndCategory(
  title: string,
  excerpt: string,
  src: IngestSourceConfig,
  publisherDomain: string,
  allowAnyScope = false
): { regionScope: 'india' | 'global_india_impact'; category: string; keep: boolean } {
  const text = `${title} ${excerpt}`;
  const isIndia =
    (src.provider_type === 'rss' && src.region_focus === 'india') ||
    INDIA_TERMS.test(text) ||
    INDIAN_DOMAINS.test(publisherDomain);
  const hasGlobalImpact = !isIndia && GLOBAL_IMPACT_TERMS.test(text);

  if (!allowAnyScope && !isIndia && !hasGlobalImpact) {
    return { regionScope: 'global_india_impact', category: src.category_default || 'Geopolitics', keep: false };
  }

  let category = src.category_default || 'Policy';
  if (/\b(chip|chips|ai|semicon|semiconductor|nvidia|whatsapp|sim|telecom|tech)\b/i.test(text)) {
    category = 'Tech & AI';
  } else if (/\b(bitcoin|crypto|market|markets|stock|stocks|shares|gold|nifty|sensex|investors|etf)\b/i.test(text)) {
    category = 'Markets';
  } else if (/\b(economy|economic|rbi|inflation|trade|tariff|rupee|ceta|fta|export)\b/i.test(text)) {
    category = 'Economy';
  } else if (/\b(defence|defense|army|military|navy|coast guard|missile|pentagon|security forces)\b/i.test(text)) {
    category = 'Defence';
  } else if (/\b(policy|parliament|election|voter|minister|shah|govt|government|regulation|sebi|court)\b/i.test(text)) {
    category = 'Policy';
  } else if (/\b(ukraine|russia|us|china|israel|iran|cuba|sanction|geopolitic|bilateral)\b/i.test(text)) {
    category = 'Geopolitics';
  }

  return {
    regionScope: isIndia ? 'india' : 'global_india_impact',
    category,
    keep: true,
  };
}

function buildCandidate(
  src: IngestSourceConfig,
  collectedAt: string,
  raw: RawItemInput
): IngestCandidate | null {
  const canonicalUrl = raw.canonicalUrl.trim();
  const title = stripHtmlAndDecode(raw.title);
  if (!canonicalUrl || !title) return null;

  let publisherDomain = raw.publisherDomain || 'unknown';
  if (!raw.publisherDomain) {
    try {
      publisherDomain = new URL(canonicalUrl).hostname.replace(/^www\./, '');
    } catch {
      return null;
    }
  }

  const cleanPubRaw = stripHtmlAndDecode(raw.publisherName || src.name || publisherDomain)
    .split(/\s*,\s*Read To Lead/i)[0]
    .trim();
  const publisherName = cleanPubRaw || publisherDomain;
  const escapedPub = publisherName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rawExStripped = stripHtmlAndDecode(raw.rawExcerpt || title)
    .replace(new RegExp(`(?:\\s*[-–—]\\s*|\\s+)${escapedPub}$`, 'i'), '')
    .trim();
  const excerpt = clipExcerpt(rawExStripped || title, raw.excerptMaxLen ?? 280);
  const { regionScope, category, keep } = classifyScopeAndCategory(
    title,
    excerpt,
    src,
    publisherDomain,
    Boolean(raw.allowAnyScope)
  );
  if (!keep) return null;

  return {
    source_id: src.id,
    canonical_url: canonicalUrl,
    title,
    excerpt,
    publisher_name: publisherName,
    publisher_domain: publisherDomain,
    region_scope: regionScope,
    category,
    published_at: parsePublishedIso(raw.rawDate, collectedAt),
    collected_at: collectedAt,
    provider_slug: src.slug,
    provider_name: src.provider_name,
  };
}

function cleanGoogleNewsTitle(title: string, sourceName?: string): string {
  if (!sourceName) return title;
  const suffix = ` - ${sourceName}`;
  return title.toLowerCase().endsWith(suffix.toLowerCase())
    ? title.slice(0, -suffix.length).trim()
    : title;
}

function readGoogleNewsRelatedLines(rawDescriptionXml: string, primaryTitle: string): string[] {
  const matches = [...rawDescriptionXml.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)];
  const bullets: string[] = [];
  for (const m of matches.slice(0, 4)) {
    const clean = stripHtmlAndDecode(m[1]);
    if (clean && clean.toLowerCase() !== primaryTitle.toLowerCase()) {
      bullets.push(clean);
    }
  }
  return bullets;
}

function parseRssCandidates(
  xml: string,
  src: IngestSourceConfig,
  collectedAt: string,
  maxItems = 4,
  allowAnyScope = false
): Array<IngestCandidate & { relatedLines?: string[] }> {
  const matches = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, maxItems);
  const items: Array<IngestCandidate & { relatedLines?: string[] }> = [];
  for (const m of matches) {
    const block = m[1];
    const sourceMeta = readRssSourceMeta(block);
    const rawTitle = readRssTag(block, 'title');
    const title = cleanGoogleNewsTitle(rawTitle, sourceMeta.name);
    const descRawMatch = block.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
    const rawDescXml = descRawMatch ? descRawMatch[1] : '';
    const decodedDesc = stripHtmlAndDecode(rawDescXml);
    const relatedLines = readGoogleNewsRelatedLines(rawDescXml, title);
    const isEchoOnly =
      !decodedDesc ||
      decodedDesc.toLowerCase().startsWith(title.toLowerCase()) ||
      (sourceMeta.name && decodedDesc.toLowerCase() === `${title} ${sourceMeta.name}`.toLowerCase());

    const candidate = buildCandidate(src, collectedAt, {
      canonicalUrl: readRssTag(block, 'link'),
      title,
      rawExcerpt: relatedLines.length > 0 ? relatedLines.join(' · ') : isEchoOnly ? title : decodedDesc,
      rawDate: readRssTag(block, 'pubDate'),
      publisherName: sourceMeta.name ?? src.name,
      publisherDomain: sourceMeta.domain,
      allowAnyScope,
      excerptMaxLen: allowAnyScope ? 440 : 280,
    });
    if (candidate) items.push({ ...candidate, relatedLines });
  }
  return items;
}

interface ApiProviderSpec {
  envVar: string;
  buildRequest: (
    apiKey: string,
    env: Record<string, string | undefined>
  ) => {
    url: string;
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  };
  extractRawItems: (payload: unknown) => RawItemInput[];
}

function extractArticlesArray(payload: unknown): RawItemInput[] {
  const obj = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
  const articles = Array.isArray(obj.articles) ? obj.articles : [];
  return articles.map((r: Record<string, unknown>) => {
    const sourceObj = (typeof r.source === 'object' && r.source !== null ? r.source : {}) as Record<string, unknown>;
    const desc = String(r.description ?? '').trim();
    const cleanContent = String(r.content ?? '')
      .replace(/\.\.\.\s*\[\d+\s*chars\]\s*$/i, '')
      .replace(/^Synopsis\s+/i, '')
      .trim();
    const combined =
      cleanContent && !desc.toLowerCase().includes(cleanContent.slice(0, 40).toLowerCase())
        ? `${desc} ${cleanContent}`.trim()
        : desc || cleanContent;

    return {
      canonicalUrl: String(r.url ?? ''),
      title: String(r.title ?? ''),
      rawExcerpt: combined,
      rawDate: r.publishedAt,
      publisherName: String(sourceObj.name ?? ''),
    };
  });
}

const API_PROVIDER_SPECS: Record<string, ApiProviderSpec> = {
  newsdata: {
    envVar: 'NEWSDATA_API_KEY',
    buildRequest: (apiKey) => ({
      url: `https://newsdata.io/api/1/latest?country=in&language=en&size=8&apikey=${encodeURIComponent(apiKey)}`,
    }),
    extractRawItems: (payload) => {
      const obj = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
      const results = Array.isArray(obj.results) ? obj.results : [];
      return results.map((r: Record<string, unknown>) => ({
        canonicalUrl: String(r.link ?? ''),
        title: String(r.title ?? ''),
        rawExcerpt: String(r.description ?? ''),
        rawDate: r.pubDate,
        publisherName: String(r.source_name ?? r.source_id ?? ''),
      }));
    },
  },
  gnews: {
    envVar: 'GNEWS_API_KEY',
    buildRequest: (apiKey) => ({
      url: `https://gnews.io/api/v4/top-headlines?country=in&lang=en&max=8&apikey=${encodeURIComponent(apiKey)}`,
    }),
    extractRawItems: extractArticlesArray,
  },
  serpapi: {
    envVar: 'SERPAPI_API_KEY',
    buildRequest: (apiKey) => ({
      url: `https://serpapi.com/search.json?engine=google_news&q=India+policy+economy+semiconductor&gl=in&hl=en&api_key=${encodeURIComponent(apiKey)}`,
    }),
    extractRawItems: (payload) => {
      const obj = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
      const rows = Array.isArray(obj.news_results) ? obj.news_results : [];
      const flattened: Array<Record<string, unknown>> = [];
      for (const row of rows as Array<Record<string, unknown>>) {
        if (Array.isArray(row.stories)) {
          for (const sub of row.stories as Array<Record<string, unknown>>) flattened.push(sub);
        }
        if (row.link && row.title) flattened.push(row);
      }
      return flattened.slice(0, 10).map((r) => {
        const sourceObj = (typeof r.source === 'object' && r.source !== null ? r.source : {}) as Record<string, unknown>;
        return {
          canonicalUrl: String(r.link ?? ''),
          title: String(r.title ?? ''),
          rawExcerpt: String(r.snippet ?? ''),
          rawDate: r.date,
          publisherName: String(sourceObj.name ?? ''),
        };
      });
    },
  },
  apify: {
    envVar: 'APIFY_API_KEY',
    buildRequest: (apiKey, env) => {
      const actorId = (env.APIFY_ACTOR_ID || 'lhotanova~google-news-scraper').trim();
      return {
        url: `https://api.apify.com/v2/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items?clean=1&format=json`,
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: 'India policy economy semiconductor global trade',
          language: 'IN:en',
          maxItems: 6,
          fetchArticleDetails: true,
          fetchArticlePage: false,
        }),
        timeoutMs: 45000,
      };
    },
    extractRawItems: (payload) => {
      const rows = Array.isArray(payload)
        ? payload
        : typeof payload === 'object' && payload !== null && Array.isArray((payload as Record<string, unknown>).items)
          ? ((payload as Record<string, unknown>).items as unknown[])
          : [];
      return (rows as Array<Record<string, unknown>>).map((r) => {
        const sourceObj = typeof r.source === 'object' && r.source !== null ? (r.source as Record<string, unknown>) : null;
        return {
          canonicalUrl: String(r.link ?? r.url ?? ''),
          title: String(r.title ?? ''),
          rawExcerpt: String(r.snippet ?? r.description ?? r.title ?? ''),
          rawDate: r.pubDate ?? r.publishedAt ?? r.date,
          publisherName: sourceObj
            ? String(sourceObj.title ?? sourceObj.name ?? '')
            : typeof r.source === 'string'
              ? r.source
              : '',
        };
      });
    },
  },
  newsapi: {
    envVar: 'NEWSAPI_KEY',
    buildRequest: (apiKey) => ({
      url: 'https://newsapi.org/v2/top-headlines?category=business&language=en&pageSize=8',
      headers: { 'X-Api-Key': apiKey },
    }),
    extractRawItems: extractArticlesArray,
  },
};

export async function fetchSourceCandidates(
  src: IngestSourceConfig,
  collectedAt: string,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<ProviderFetchResult> {
  if (src.provider_type === 'rss') {
    if (!src.feed_url) {
      return { slug: src.slug, provider: 'rss', status: 'error', fetchedCount: 0, candidates: [], errorMessage: 'Missing feed_url' };
    }
    try {
      const res = await fetchImpl(src.feed_url, {
        headers: { 'User-Agent': 'NexisNewsBot/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return { slug: src.slug, provider: 'rss', status: 'error', httpStatus: res.status, fetchedCount: 0, candidates: [] };
      }
      const candidates = parseRssCandidates(await res.text(), src, collectedAt);
      return { slug: src.slug, provider: 'rss', status: 'synced', httpStatus: res.status, fetchedCount: candidates.length, candidates };
    } catch (error) {
      return {
        slug: src.slug,
        provider: 'rss',
        status: 'error',
        fetchedCount: 0,
        candidates: [],
        errorMessage: error instanceof Error ? error.message : 'RSS fetch failed',
      };
    }
  }

  const spec = API_PROVIDER_SPECS[src.provider_name];
  if (!spec) {
    return {
      slug: src.slug,
      provider: src.provider_name,
      status: 'error',
      fetchedCount: 0,
      candidates: [],
      errorMessage: `Unsupported API provider: ${src.provider_name}`,
    };
  }

  const apiKey = env[spec.envVar]?.trim();
  if (!apiKey) {
    return {
      slug: src.slug,
      provider: src.provider_name,
      status: 'missing_key',
      fetchedCount: 0,
      candidates: [],
      errorMessage: `Set ${spec.envVar} on server or bind in n8n UI.`,
    };
  }

  try {
    const req = spec.buildRequest(apiKey, env);
    const res = await fetchImpl(req.url, {
      method: req.method ?? 'GET',
      headers: { 'User-Agent': 'NexisNewsBot/1.0', ...(req.headers ?? {}) },
      ...(req.body ? { body: req.body } : {}),
      signal: AbortSignal.timeout(req.timeoutMs ?? 10000),
    });
    if (!res.ok) {
      return {
        slug: src.slug,
        provider: src.provider_name,
        status: 'error',
        httpStatus: res.status,
        fetchedCount: 0,
        candidates: [],
        errorMessage: `${src.provider_name} upstream HTTP ${res.status}`,
      };
    }
    const payload: unknown = await res.json();
    const rawItems = spec.extractRawItems(payload);
    const candidates = rawItems
      .map((item) => buildCandidate(src, collectedAt, item))
      .filter((item): item is IngestCandidate => item !== null);

    return {
      slug: src.slug,
      provider: src.provider_name,
      status: 'synced',
      httpStatus: res.status,
      fetchedCount: candidates.length,
      candidates,
    };
  } catch (error) {
    return {
      slug: src.slug,
      provider: src.provider_name,
      status: 'error',
      fetchedCount: 0,
      candidates: [],
      errorMessage: error instanceof Error ? error.message : 'API request failed',
    };
  }
}

export interface LiveSearchArticle {
  id: string;
  source_id: string | null;
  cluster_id: string | null;
  canonical_url: string;
  title: string;
  excerpt: string;
  author: string | null;
  publisher_name: string;
  publisher_domain: string;
  publisher_logo_url: string | null;
  region_scope: 'india' | 'global_india_impact';
  category: string;
  india_impact_score: number;
  india_impact_label: string;
  ai_summary: string | null;
  ai_key_takeaways: string[];
  ai_india_impact_analysis: string | null;
  ai_citations: Array<{ publisher: string; url: string }>;
  ai_generated: boolean;
  ai_model: string | null;
  published_at: string;
  collected_at: string;
}

export function buildSynthesizedTopicBrief(
  c: Pick<
    IngestCandidate,
    'title' | 'excerpt' | 'publisher_name' | 'region_scope' | 'category'
  >,
  relatedLines: string[] = []
): {
  ai_summary: string;
  ai_key_takeaways: string[];
  ai_india_impact_analysis: string;
  india_impact_score: number;
  india_impact_label: string;
} {
  const text = `${c.title} ${c.excerpt}`;
  const hasRichExcerpt =
    c.excerpt.trim().length > 0 &&
    c.excerpt.trim().toLowerCase() !== c.title.trim().toLowerCase();

  const cleanLead = hasRichExcerpt ? c.excerpt : '';
  const ai_summary = cleanLead
    ? `${c.publisher_name} reports: ${cleanLead}`
    : `${c.publisher_name} reported on this ${c.category.toLowerCase()} development (${c.region_scope === 'india' ? 'India domestic focus' : 'global Watchlist with India relevance'}).`;

  const metricsFound =
    text.match(/\b(?:Rs\.?|INR|USD|\$|₹)?\s?\d+(?:[.,]\d+)?\s?(?:%|bps|crore|cr|lakh|billion|million|trillion)\b/gi) ??
    [];

  const takeaways: string[] = [];
  if (hasRichExcerpt) {
    takeaways.push(clipExcerpt(c.excerpt, 180));
  }
  if (metricsFound.length > 0) {
    takeaways.push(`Key figures referenced in snippet: ${[...new Set(metricsFound.map((m) => m.trim()))].slice(0, 3).join(', ')}.`);
  }
  for (const rel of relatedLines.slice(0, 2)) {
    takeaways.push(`Related coverage: ${clipExcerpt(rel, 140)}`);
  }
  if (takeaways.length === 0) {
    takeaways.push(
      `Published by ${c.publisher_name} (${c.category} · ${c.region_scope === 'india' ? 'India First' : 'Global → India Impact'}).`
    );
  }

  let impactAnalysis: string;
  let score = c.region_scope === 'india' ? 78 : 71;
  let label = c.region_scope === 'india' ? 'Direct Coverage' : 'Watchlist';

  if (/\b(weather|imd|rain|rainfall|snowfall|fog|cold day|monsoon|cyclone|storm|western disturbance|temperature|el nino|heatwave|flood)\b/i.test(text)) {
    const cleanWeatherSnippet = (hasRichExcerpt ? clipExcerpt(c.excerpt, 185) : c.title).replace(/\.+$/, '');
    impactAnalysis = `Weather & climate brief (${c.publisher_name}): ${cleanWeatherSnippet}. Regional forecasts may influence rail/air logistics, power demand, or farm supply chains.`;
    score = 83;
    label = c.region_scope === 'india' ? 'Direct Coverage' : 'Watchlist';
  } else if (/\b(rbi|mpc|repo|inflation|cpi|interest rate|monetary)\b/i.test(text)) {
    impactAnalysis = `Monetary & liquidity assessment (${c.publisher_name}): Rate and inflation signals here may influence Indian G-Sec yields, bank lending rates, and household EMI expectations depending on subsequent MPC guidance.`;
    score = 86;
    label = 'Direct Policy';
  } else if (/\b(chip|chips|semicon|semiconductor|nvidia|ai|gpu|telecom|whatsapp)\b/i.test(text)) {
    impactAnalysis = `Tech & industrial assessment (${c.publisher_name}): Reported hardware or digital policy moves could shape India's Semicon 2.0 partnerships, AI compute access, or domestic platform compliance.`;
    score = 84;
    label = c.region_scope === 'india' ? 'Direct Policy' : 'High Impact';
  } else if (/\b(tariff|trade|fta|export|import|ceta|customs|rupee|oil|crude)\b/i.test(text)) {
    impactAnalysis = `Trade & macro assessment (${c.publisher_name}): Shifts in tariff terms or commodity costs could affect Indian exporter margins, import bills, and rupee stability.`;
    score = 82;
    label = 'High Impact';
  } else if (/\b(defence|defense|navy|army|military|missile|coast guard|border)\b/i.test(text)) {
    impactAnalysis = `Strategic security assessment (${c.publisher_name}): Operational or defence updates highlighted here may bear on India's regional security posture and maritime corridor readiness.`;
    score = 81;
    label = 'Direct Coverage';
  } else if (/\b(bitcoin|crypto|market|markets|stock|nifty|sensex|gold|etf|investor)\b/i.test(text)) {
    impactAnalysis = `Capital markets assessment (${c.publisher_name}): Asset flows and valuation moves may create near-term volatility spillover for Indian equities, bullion demand, or domestic investor risk appetite.`;
    score = 75;
    label = 'Moderate Impact';
  } else {
    impactAnalysis = hasRichExcerpt
      ? `${c.publisher_name}: ${clipExcerpt(c.excerpt, 195)}`
      : `${c.publisher_name} filed a ${c.category.toLowerCase()} report (${c.region_scope === 'india' ? 'India regional/domestic relevance' : 'potential global spillover on India'}); source context is fetched when inspecting this story.`;
  }

  return {
    ai_summary,
    ai_key_takeaways: takeaways.slice(0, 4),
    ai_india_impact_analysis: impactAnalysis,
    india_impact_score: score,
    india_impact_label: label,
  };
}

function candidateToSearchArticle(
  c: IngestCandidate & { relatedLines?: string[] },
  idx: number,
  prefix: string
): LiveSearchArticle {
  const brief = buildSynthesizedTopicBrief(c, c.relatedLines ?? []);
  return {
    id: `${prefix}-${idx}-${Buffer.from(c.canonical_url).toString('base64url').slice(0, 12)}`,
    source_id: null,
    cluster_id: null,
    canonical_url: c.canonical_url,
    title: c.title,
    excerpt: c.excerpt,
    author: null,
    publisher_name: c.publisher_name,
    publisher_domain: c.publisher_domain,
    publisher_logo_url: null,
    region_scope: c.region_scope,
    category: c.category,
    india_impact_score: brief.india_impact_score,
    india_impact_label: brief.india_impact_label,
    ai_summary: brief.ai_summary,
    ai_key_takeaways: brief.ai_key_takeaways,
    ai_india_impact_analysis: brief.ai_india_impact_analysis,
    ai_citations: [{ publisher: c.publisher_name, url: c.canonical_url }],
    ai_generated: false,
    ai_model: 'Nexis Metadata Synthesizer',
    published_at: c.published_at,
    collected_at: c.collected_at,
  };
}

export async function fetchBingNewsSearchArticles(
  query: string,
  limit = 10,
  fetchImpl: typeof fetch = fetch
): Promise<LiveSearchArticle[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];
  const collectedAt = new Date().toISOString();
  const rssUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(cleanQuery)}&format=rss&mkt=en-IN`;

  try {
    const res = await fetchImpl(rssUrl, {
      headers: { 'User-Agent': 'NexisNews/1.0 (https://nexisnews.app)' },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const matches = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, limit);
    const results: LiveSearchArticle[] = [];

    const bingSrc: IngestSourceConfig = {
      id: 'bing-news-search',
      slug: 'bing-news-india',
      name: 'Bing News India',
      provider_type: 'rss',
      provider_name: 'bing_news',
      feed_url: rssUrl,
      region_focus: 'india',
      category_default: 'Policy',
    };

    for (let idx = 0; idx < matches.length; idx += 1) {
      const block = matches[idx][1];
      const rawTitle = readRssTag(block, 'title');
      const rawLink = stripHtmlAndDecode(readRssTag(block, 'link'));
      let directUrl = rawLink;
      try {
        const parsedLink = new URL(rawLink);
        const unwrapped = parsedLink.searchParams.get('url');
        if (unwrapped && unwrapped.startsWith('http')) {
          directUrl = unwrapped;
        }
      } catch {
        // Keep rawLink if URL parse fails
      }

      const publisherTagMatch = block.match(/<News:Source[^>]*>([\s\S]*?)<\/News:Source>/i);
      const publisherName = publisherTagMatch ? stripHtmlAndDecode(publisherTagMatch[1]) : undefined;
      const cleanTitle = cleanGoogleNewsTitle(rawTitle, publisherName);
      const rawDesc = trimIncompleteEnding(stripHtmlAndDecode(readRssTag(block, 'description')));

      const candidate = buildCandidate(bingSrc, collectedAt, {
        canonicalUrl: directUrl,
        title: cleanTitle,
        rawExcerpt: rawDesc || cleanTitle,
        rawDate: readRssTag(block, 'pubDate'),
        publisherName,
        allowAnyScope: true,
        excerptMaxLen: 460,
      });
      if (!candidate) continue;
      results.push(candidateToSearchArticle(candidate, idx, 'bing-live'));
    }

    return results;
  } catch {
    return [];
  }
}

export async function fetchGoogleNewsSearchArticles(
  query: string,
  limit = 10,
  fetchImpl: typeof fetch = fetch
): Promise<LiveSearchArticle[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];
  const collectedAt = new Date().toISOString();
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(cleanQuery)}&hl=en-IN&gl=IN&ceid=IN:en`;

  try {
    const res = await fetchImpl(url, {
      headers: { 'User-Agent': 'NexisNewsBot/1.0' },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const gnewsSrc: IngestSourceConfig = {
      id: 'google-news-search',
      slug: 'google-news-india',
      name: 'Google News India',
      provider_type: 'rss',
      provider_name: 'google_news',
      feed_url: url,
      region_focus: 'india',
      category_default: 'Policy',
    };

    const items = parseRssCandidates(xml, gnewsSrc, collectedAt, limit, true);
    return items.map((c, idx) => candidateToSearchArticle(c, idx, 'gnews-live'));
  } catch {
    return [];
  }
}

function mergeDeduplicatedLiveBatches(batches: LiveSearchArticle[][]): LiveSearchArticle[] {
  const rawMerged: LiveSearchArticle[] = [];
  const seenTitles = new Map<string, number>();

  for (const batch of batches) {
    for (const item of batch) {
      const key = normalizeCompareText(item.title);
      if (!key) continue;
      const existingIdx = seenTitles.get(key);
      if (existingIdx !== undefined) {
        const prev = rawMerged[existingIdx];
        const prevIsThin =
          prev.canonical_url.includes('news.google.com') ||
          prev.excerpt.length <= prev.title.length + 14;
        const nextIsRicher =
          !item.canonical_url.includes('news.google.com') &&
          item.excerpt.length > item.title.length + 20;
        if (prevIsThin && nextIsRicher) {
          rawMerged[existingIdx] = item;
        }
        continue;
      }
      seenTitles.set(key, rawMerged.length);
      rawMerged.push(item);
    }
  }
  return rawMerged;
}

async function preEnrichDirectSearchArticles(
  articles: LiveSearchArticle[],
  fetchImpl: typeof fetch,
  maxEnrich = 6
): Promise<LiveSearchArticle[]> {
  return Promise.all(
    articles.map(async (item, idx) => {
      const isGoogleStub = item.canonical_url.includes('news.google.com/rss/articles');
      const isThin =
        item.excerpt.trim().length <= item.title.trim().length + 14 ||
        isDuplicateOrHeadlineEcho(item.excerpt, item.title);
      if (isGoogleStub || !isThin || idx >= maxEnrich) return item;

      try {
        const res = await fetchImpl(item.canonical_url, {
          headers: BROWSER_FETCH_HEADERS,
          signal: AbortSignal.timeout(2200),
        });
        if (!res.ok) return item;
        const html = await res.text();
        const extracted = extractCleanHtmlSummary(html, item.title);
        if (!extracted.summary) return item;

        const updatedExcerpt = clipExcerpt(extracted.summary, 420);
        const reBrief = buildSynthesizedTopicBrief({
          title: item.title,
          excerpt: updatedExcerpt,
          publisher_name: item.publisher_name,
          region_scope: item.region_scope,
          category: item.category,
        });
        return {
          ...item,
          excerpt: updatedExcerpt,
          ai_summary: reBrief.ai_summary,
          ai_key_takeaways: extracted.highlights.length > 0 ? extracted.highlights : reBrief.ai_key_takeaways,
          ai_india_impact_analysis: reBrief.ai_india_impact_analysis,
        };
      } catch {
        return item;
      }
    })
  );
}

export async function fetchLiveMultiSourceSearchArticles(
  query: string,
  env: Record<string, string | undefined> = process.env,
  limit = 12,
  fetchImpl: typeof fetch = fetch
): Promise<{ articles: LiveSearchArticle[]; googleNewsCount: number }> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return { articles: [], googleNewsCount: 0 };
  const collectedAt = new Date().toISOString();

  const tasks: Array<Promise<LiveSearchArticle[]>> = [];

  // 1. GNews Search API (provides full publisher excerpts when GNEWS_API_KEY is configured)
  const gnewsKey = env.GNEWS_API_KEY?.trim();
  if (gnewsKey) {
    const gnSrc: IngestSourceConfig = {
      id: 'gnews-search',
      slug: 'gnews-india',
      name: 'GNews India',
      provider_type: 'api',
      provider_name: 'gnews',
      feed_url: null,
      region_focus: 'india',
      category_default: 'Policy',
    };
    tasks.push(
      fetchImpl(
        `https://gnews.io/api/v4/search?q=${encodeURIComponent(cleanQuery)}&lang=en&max=5&apikey=${encodeURIComponent(gnewsKey)}`,
        { signal: AbortSignal.timeout(6000) }
      )
        .then(async (res) => {
          if (!res.ok) return [];
          const payload: unknown = await res.json();
          const raw = extractArticlesArray(payload);
          return raw
            .map((r) => buildCandidate(gnSrc, collectedAt, { ...r, allowAnyScope: true, excerptMaxLen: 460 }))
            .filter((x): x is IngestCandidate => x !== null)
            .map((c, idx) => candidateToSearchArticle(c, idx, 'gnews-api'));
        })
        .catch(() => [])
    );
  }

  // 2. NewsData.io Search API (provides full publisher excerpts when NEWSDATA_API_KEY is configured)
  const newsdataKey = env.NEWSDATA_API_KEY?.trim();
  if (newsdataKey) {
    const ndSrc: IngestSourceConfig = {
      id: 'newsdata-search',
      slug: 'newsdata-india',
      name: 'NewsData.io India',
      provider_type: 'api',
      provider_name: 'newsdata',
      feed_url: null,
      region_focus: 'india',
      category_default: 'Policy',
    };
    tasks.push(
      fetchImpl(
        `https://newsdata.io/api/1/latest?language=en&q=${encodeURIComponent(cleanQuery)}&size=5&apikey=${encodeURIComponent(newsdataKey)}`,
        { signal: AbortSignal.timeout(6000) }
      )
        .then(async (res) => {
          if (!res.ok) return [];
          const payload = (await res.json()) as Record<string, unknown>;
          const rows = Array.isArray(payload.results) ? payload.results : [];
          return (rows as Array<Record<string, unknown>>)
            .map((r) =>
              buildCandidate(ndSrc, collectedAt, {
                canonicalUrl: String(r.link ?? ''),
                title: String(r.title ?? ''),
                rawExcerpt: String(r.description ?? ''),
                rawDate: r.pubDate,
                publisherName: String(r.source_name ?? r.source_id ?? ''),
                allowAnyScope: true,
                excerptMaxLen: 460,
              })
            )
            .filter((x): x is IngestCandidate => x !== null)
            .map((c, idx) => candidateToSearchArticle(c, idx, 'newsdata-api'));
        })
        .catch(() => [])
    );
  }

  // 3. Bing News India RSS (direct publisher URLs + lead excerpts in ~350ms, all themes)
  tasks.push(fetchBingNewsSearchArticles(cleanQuery, limit, fetchImpl));

  // 4. Google News India RSS search (all themes, placed after rich-excerpt sources so deduplication prefers real summaries)
  const googleTask = fetchGoogleNewsSearchArticles(cleanQuery, limit, fetchImpl);
  tasks.push(googleTask);

  const settled = await Promise.all(tasks);
  const googleResults = settled[settled.length - 1] ?? [];
  const rawMerged = mergeDeduplicatedLiveBatches(settled);

  const filtered = filterAndRankSearchArticles(cleanQuery, rawMerged).slice(0, limit);
  const enrichedArticles = await preEnrichDirectSearchArticles(filtered, fetchImpl, 6);

  return { articles: enrichedArticles, googleNewsCount: googleResults.length };
}

const GENERIC_QUERY_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'about',
  'news',
  'latest',
  'today',
  'what',
  'why',
  'when',
  'how',
  'india',
  'indian',
  'update',
  'updates',
  'report',
]);

const TOPIC_SYNONYMS: Record<string, string[]> = {
  weather: ['imd', 'rain', 'rainfall', 'fog', 'cold', 'snow', 'snowfall', 'monsoon', 'cyclone', 'storm', 'disturbance', 'temperature', 'climate', 'heatwave'],
  rbi: ['mpc', 'repo', 'rate', 'inflation', 'monetary', 'liquidity'],
  monetary: ['mpc', 'repo', 'rate', 'inflation', 'rbi', 'liquidity'],
  policy: ['mpc', 'rate', 'bill', 'cabinet', 'ministry', 'regulation'],
  semiconductor: ['chip', 'chips', 'semicon', 'fab', 'wafer', 'nvidia', 'osat'],
  chip: ['chips', 'semiconductor', 'semicon', 'fab', 'nvidia'],
  tariff: ['tariffs', 'trade', 'customs', 'duty', 'ceta', 'export'],
  market: ['markets', 'nifty', 'sensex', 'stock', 'stocks', 'equity', 'bitcoin', 'crypto'],
};

export function extractTopicTokens(query: string): string[] {
  const allTokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);
  const base = allTokens.filter((w) => !GENERIC_QUERY_STOPWORDS.has(w));
  const seedTokens = base.length > 0 ? base : allTokens;
  const expanded = new Set<string>();
  for (const tok of seedTokens) {
    expanded.add(tok);
    for (const syn of TOPIC_SYNONYMS[tok] ?? []) expanded.add(syn);
  }
  return [...expanded];
}

export function filterAndRankSearchArticles<
  T extends { title: string; excerpt: string; published_at: string }
>(query: string, items: T[]): T[] {
  const tokens = extractTopicTokens(query);
  const wantsCricket = /\b(cricket|odi|t20|test match|ipl|pitch)\b/i.test(query);

  const relevant =
    tokens.length === 0
      ? items
      : items.filter((item) => {
          const hay = `${item.title} ${item.excerpt}`.toLowerCase();
          return tokens.some((tok) => hay.includes(tok));
        });

  const pool = relevant.length > 0 ? relevant : items;

  const scoreItem = (item: T): number => {
    const hasRichExcerpt = item.excerpt.trim().toLowerCase() !== item.title.trim().toLowerCase();
    const isCricketNoise =
      !wantsCricket && /\b(playing 11|pitch report|fantasy|odi|t20|live streaming)\b/i.test(item.title);
    const isIndia = (item as { region_scope?: string }).region_scope === 'india';
    const hay = `${item.title} ${item.excerpt}`.toLowerCase();
    const matchCount = tokens.filter((t) => hay.includes(t)).length;
    return (isIndia ? 15 : 0) + (hasRichExcerpt ? 20 : 0) + matchCount * 10 - (isCricketNoise ? 25 : 0);
  };

  return [...pool].sort((a, b) => scoreItem(b) - scoreItem(a));
}

function splitCleanSentences(text: string): string[] {
  return text
    .replace(/^Synopsis\s+/i, '')
    .replace(/Find Latest.*?www\.[a-z0-9.-]+/gi, '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 28);
}

const CAUSAL_PATTERN =
  /\b(because|due to|driven by|amid|following|after|triggered by|caused by|linked to|prompted by|western disturbance|el nino|vote|voted|hiking|hike|inflation|shortage|sanction|tariff|incentive|under|expected|predicted|likely)\b/i;

export interface BuiltTopicDossier {
  query: string;
  headline: string;
  currentSummary: string;
  backgroundAndWhy: string;
  previousContextSummary: string;
  timeline: Array<{
    timestamp: string;
    title: string;
    detail: string;
    publisher: string;
    url: string;
    isHistorical: boolean;
  }>;
  keyFacts: string[];
  sourcesCited: Array<{ publisher: string; url: string; scope: string }>;
  currentCount: number;
  previousCount: number;
  aiGenerated: boolean;
  modelLabel: string;
}

export function buildTopicDossier(
  query: string,
  previousDbArticles: LiveSearchArticle[],
  liveArticles: LiveSearchArticle[]
): BuiltTopicDossier {
  const combined: Array<LiveSearchArticle & { isHistorical: boolean }> = [];
  const seen = new Set<string>();

  for (const item of previousDbArticles) {
    const key = item.title.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({ ...item, isHistorical: true });
  }
  for (const item of liveArticles) {
    const key = item.title.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push({ ...item, isHistorical: false });
  }

  const newestFirst = [...combined].sort(
    (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)
  );
  const oldestFirst = [...combined].sort(
    (a, b) => Date.parse(a.published_at) - Date.parse(b.published_at)
  );

  const cleanSentenceOutput = (rawText: string, publisher: string): string => {
    let s = rawText
      .replace(/^(?:Weather & climate brief|Monetary & liquidity assessment|Tech & industrial assessment|Trade & macro assessment|Strategic security assessment|Capital markets assessment|Policy & sector assessment|Global spillover assessment)\s*\([^)]+\):\s*/i, '')
      .replace(new RegExp(`^${publisher.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+reports:\\s*`, 'i'), '')
      .replace(new RegExp(`\\s*[-–—]?\\s*${publisher.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), '')
      .trim()
      .replace(/\.+$/, '');
    return s;
  };

  // 1. Current Summary ("What is happening right now")
  const currentSentences: string[] = [];
  const usedFingerprints = new Set<string>();
  const isDuplicateSentence = (s: string) => {
    const fp = s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 48);
    if (!fp || usedFingerprints.has(fp)) return true;
    usedFingerprints.add(fp);
    return false;
  };

  const richPool = newestFirst.filter(
    (a) => a.excerpt.trim().toLowerCase() !== a.title.trim().toLowerCase()
  );
  const summarySourceList = richPool.length > 0 ? richPool : newestFirst;
  const currentPool = summarySourceList.filter((a) => !a.isHistorical);
  const currentCandidates = currentPool.length > 0 ? currentPool : summarySourceList;
  const maxCurrentSentences = currentCandidates.length > 2 ? 3 : 2;

  for (const art of currentCandidates.slice(0, 5)) {
    const sourceText = art.excerpt.trim().toLowerCase() !== art.title.trim().toLowerCase()
      ? art.excerpt
      : art.title;
    const rawCandidate = splitCleanSentences(sourceText)[0] ?? sourceText;
    const cleaned = cleanSentenceOutput(rawCandidate, art.publisher_name);
    if (cleaned.length >= 24 && !isDuplicateSentence(cleaned)) {
      currentSentences.push(`${art.publisher_name}: ${cleaned}.`);
    }
    if (currentSentences.length >= maxCurrentSentences) break;
  }

  const currentSummary =
    currentSentences.length > 0
      ? currentSentences.join(' ')
      : `No recent coverage matched "${query}" across active sources.`;

  // 2. Background & Why ("What happened & why it is happening — linking current + previous data")
  const whyParts: string[] = [];
  const whyOrdered = [...newestFirst.filter((a) => a.isHistorical), ...newestFirst.filter((a) => !a.isHistorical)];
  for (const art of whyOrdered) {
    const blocks = [art.excerpt, art.ai_summary ?? '', art.ai_india_impact_analysis ?? ''];
    for (const block of blocks) {
      for (const rawSent of splitCleanSentences(block)) {
        const cleaned = cleanSentenceOutput(rawSent, art.publisher_name);
        if (cleaned.length < 28 || !CAUSAL_PATTERN.test(cleaned)) continue;
        if (isDuplicateSentence(cleaned)) continue;
        const tag = art.isHistorical ? 'Earlier · ' : '';
        whyParts.push(`${tag}${art.publisher_name}: ${cleaned}.`);
        if (whyParts.length >= 3) break;
      }
      if (whyParts.length >= 3) break;
    }
    if (whyParts.length >= 3) break;
  }

  // Add secondary non-duplicate background sentences if fewer than 2 causal lines were found
  if (whyParts.length < 2) {
    for (const art of summarySourceList) {
      for (const rawSent of splitCleanSentences(art.excerpt)) {
        const cleaned = cleanSentenceOutput(rawSent, art.publisher_name);
        if (cleaned.length < 28 || isDuplicateSentence(cleaned)) continue;
        whyParts.push(`${art.publisher_name}: ${cleaned}.`);
        if (whyParts.length >= 2) break;
      }
      if (whyParts.length >= 2) break;
    }
  }

  const backgroundAndWhy =
    whyParts.length > 0
      ? whyParts.join(' ')
      : `Current headlines focus on developing events around "${query}"; deeper causal context will enrich automatically as full publisher updates arrive.`;

  // 3. Explicit Previous + Current Linkage Summary
  const earliestIso = oldestFirst[0]?.published_at;
  const latestIso = newestFirst[0]?.published_at;
  const formatShort = (iso?: string) => {
    if (!iso) return 'N/A';
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date(iso));
  };

  const previousContextSummary =
    previousDbArticles.length > 0
      ? `Combined ${liveArticles.length} live multi-source reports with ${previousDbArticles.length} previously stored archive articles spanning ${formatShort(earliestIso)} IST to ${formatShort(latestIso)} IST.`
      : combined.length > 0
        ? `Synthesized across ${liveArticles.length} multi-source reports spanning ${formatShort(earliestIso)} IST to ${formatShort(latestIso)} IST (no older matching archive rows were previously stored for "${query}").`
        : `No stored or live records matched "${query}".`;

  // 4. Chronological Timeline (oldest -> newest so user sees how it unfolded)
  const timeline = oldestFirst.slice(0, 6).map((item) => {
    const firstSent =
      splitCleanSentences(item.excerpt)[0] ??
      (item.excerpt.toLowerCase() !== item.title.toLowerCase() ? item.excerpt : item.title);
    return {
      timestamp: item.published_at,
      title: item.title,
      detail: clipExcerpt(firstSent, 190),
      publisher: item.publisher_name,
      url: item.canonical_url,
      isHistorical: item.isHistorical,
    };
  });

  // 5. Key Facts & Unique Sources Cited
  const keyFacts: string[] = [];
  for (const art of summarySourceList) {
    for (const s of splitCleanSentences(`${art.excerpt} ${art.title}`)) {
      if (keyFacts.length >= 4) break;
      const norm = s.toLowerCase();
      if (!keyFacts.some((k) => k.toLowerCase().includes(norm.slice(0, 28)))) {
        keyFacts.push(`${clipExcerpt(s, 175)} (${art.publisher_name})`);
      }
    }
    if (keyFacts.length >= 4) break;
  }

  const sourcesCited: Array<{ publisher: string; url: string; scope: string }> = [];
  const seenPubs = new Set<string>();
  for (const art of newestFirst) {
    const pubKey = art.publisher_name.toLowerCase();
    if (seenPubs.has(pubKey)) continue;
    seenPubs.add(pubKey);
    sourcesCited.push({
      publisher: art.publisher_name,
      url: art.canonical_url,
      scope: art.region_scope,
    });
    if (sourcesCited.length >= 8) break;
  }

  return {
    query,
    headline: `Unified Brief: "${query}" — Current News, Background & Timeline`,
    currentSummary,
    backgroundAndWhy,
    previousContextSummary,
    timeline,
    keyFacts,
    sourcesCited,
    currentCount: liveArticles.length,
    previousCount: previousDbArticles.length,
    aiGenerated: false,
    modelLabel: 'Nexis Multi-Source Synthesizer (Current + Archive)',
  };
}

const STRICT_STORY_STOPWORDS = new Set([
  ...GENERIC_QUERY_STOPWORDS,
  'tomorrow',
  'december',
  'january',
  'february',
  'march',
  'april',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'says',
  'said',
  'amid',
  'over',
  'after',
  'under',
  'into',
  'check',
  'gets',
  'plan',
  'plans',
  'turns',
  'hits',
  'take',
  'takes',
  'first',
  'live',
  'new',
  'state',
  'states',
  'govt',
  'government',
  'minister',
  'market',
  'markets',
  'policy',
  'world',
  'global',
  'company',
  'companies',
  'year',
  'years',
  'month',
  'week',
  'days',
  'day',
  'city',
  'cities',
  'delhi',
  'mumbai',
  'next',
  'more',
  'could',
  'likely',
  'may',
  'war',
  'chest',
  'play',
  'big',
  'role',
  'turn',
  'set',
]);

const STORY_TOKEN_CANONICAL: Record<string, string> = {
  chip: 'semiconductor',
  chips: 'semiconductor',
  semicon: 'semiconductor',
  semiconductors: 'semiconductor',
  semiconductor: 'semiconductor',
  tariffs: 'tariff',
  rates: 'rate',
  forecasts: 'forecast',
  clusters: 'cluster',
  startups: 'startup',
  incentives: 'incentive',
};

export function extractStrictStoryTokens(title: string): string[] {
  const words = title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STRICT_STORY_STOPWORDS.has(w) && !/^\d+$/.test(w))
    .map((w) => STORY_TOKEN_CANONICAL[w] ?? w);
  return [...new Set(words)];
}

export interface StoryPastCandidate {
  id?: string;
  cluster_id?: string | null;
  canonical_url: string;
  title: string;
  excerpt: string;
  publisher_name: string;
  published_at: string;
  ai_summary?: string | null;
}

export function selectStrictlyRelatedPastArticles<T extends StoryPastCandidate>(
  current: Pick<StoryPastCandidate, 'canonical_url' | 'title' | 'excerpt' | 'published_at' | 'cluster_id'>,
  candidates: T[],
  limit = 5
): T[] {
  const currentMs = Date.parse(current.published_at);
  if (Number.isNaN(currentMs)) return [];

  const titleTokens = extractStrictStoryTokens(current.title);
  const combinedCurrentTokens = extractStrictStoryTokens(`${current.title} ${current.excerpt.slice(0, 140)}`);
  const currentTitleNorm = current.title.toLowerCase().trim();
  const currentUrlNorm = current.canonical_url.toLowerCase().trim();

  const scored: Array<{ item: T; score: number }> = [];
  const seenTitles = new Set<string>([currentTitleNorm]);
  const seenUrls = new Set<string>([currentUrlNorm]);

  for (const item of candidates) {
    const itemMs = Date.parse(item.published_at);
    // Must be published strictly earlier than the clicked article (by >= 60s)
    if (Number.isNaN(itemMs) || itemMs >= currentMs - 60_000) continue;

    const itemUrl = item.canonical_url.toLowerCase().trim();
    const itemTitle = item.title.toLowerCase().trim();
    if (seenUrls.has(itemUrl) || seenTitles.has(itemTitle)) continue;

    const sameCluster = Boolean(
      current.cluster_id && item.cluster_id && current.cluster_id === item.cluster_id
    );

    const candTokens = extractStrictStoryTokens(`${item.title} ${item.excerpt}`);
    const candSet = new Set(candTokens);
    const titleOverlap = titleTokens.filter((t) => candSet.has(t)).length;
    const broaderOverlap = combinedCurrentTokens.filter((t) => candSet.has(t)).length;

    // Require genuine topic overlap (never attach 0-overlap items from loose clusters or ancient >1yr archives)
    const ageDays = (currentMs - itemMs) / 86_400_000;
    if (ageDays > 365 && titleOverlap < 2) continue;

    const passesStrictGate =
      (sameCluster && broaderOverlap >= 1) ||
      titleOverlap >= 2 ||
      (broaderOverlap >= 2 && titleOverlap >= 1) ||
      (titleTokens.length === 1 && titleOverlap === 1);

    if (!passesStrictGate) continue;

    // Avoid duplicate re-syndication of the exact same headline (>=85% overlap)
    const itemTitleWords = extractStrictStoryTokens(item.title);
    const titleJaccard =
      titleTokens.length > 0 && itemTitleWords.length > 0
        ? itemTitleWords.filter((w) => titleTokens.includes(w)).length /
          Math.max(titleTokens.length, itemTitleWords.length)
        : 0;
    if (titleJaccard >= 0.85 && !sameCluster) continue;

    seenUrls.add(itemUrl);
    seenTitles.add(itemTitle);
    const recencyBoost = ageDays <= 180 ? 25 : 0;
    const score = (sameCluster ? 40 : 0) + titleOverlap * 25 + broaderOverlap * 8 + recencyBoost;
    scored.push({ item, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || Date.parse(b.item.published_at) - Date.parse(a.item.published_at))
    .slice(0, limit)
    .map((s) => s.item);
}

export function buildStoryPastContext(
  current: Pick<
    StoryPastCandidate,
    'canonical_url' | 'title' | 'excerpt' | 'publisher_name' | 'published_at' | 'ai_summary'
  >,
  relatedPast: StoryPastCandidate[]
): {
  strictQueryUsed: string;
  matchedCount: number;
  backgroundSummary: string;
  timeline: Array<{
    timestamp: string;
    title: string;
    detail: string;
    publisher: string;
    url: string;
    isCurrent: boolean;
  }>;
} {
  const strictTokens = extractStrictStoryTokens(current.title).slice(0, 4);
  const strictQueryUsed = strictTokens.join(' ');

  if (relatedPast.length === 0) {
    const cleanLead =
      current.excerpt.trim().toLowerCase() !== current.title.trim().toLowerCase()
        ? current.excerpt
        : current.ai_summary || current.title;
    return {
      strictQueryUsed,
      matchedCount: 0,
      backgroundSummary: `No directly related earlier developments were found in the Nexis archive or past coverage for "${current.title}". Current context (${current.publisher_name}): ${clipExcerpt(cleanLead, 260)}`,
      timeline: [],
    };
  }

  const chronologicalPast = [...relatedPast].sort(
    (a, b) => Date.parse(a.published_at) - Date.parse(b.published_at)
  );

  const summaryParts = chronologicalPast.slice(0, 3).map((past) => {
    const rawDetail =
      past.excerpt && past.excerpt.trim().toLowerCase() !== past.title.trim().toLowerCase()
        ? past.excerpt
        : past.ai_summary || past.title;
    const sent = splitCleanSentences(rawDetail)[0] ?? rawDetail;
    const dateLabel = new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(past.published_at));
    return `${past.publisher_name} (${dateLabel}): ${clipExcerpt(sent.replace(/\.$/, ''), 160)}.`;
  });

  const timeline = [
    ...chronologicalPast.map((p) => {
      const hasDesc = p.excerpt && p.excerpt.trim().toLowerCase() !== p.title.trim().toLowerCase();
      return {
        timestamp: p.published_at,
        title: p.title,
        detail: clipExcerpt(hasDesc ? p.excerpt : p.ai_summary || p.title, 180),
        publisher: p.publisher_name,
        url: p.canonical_url,
        isCurrent: false,
      };
    }),
    {
      timestamp: current.published_at,
      title: current.title,
      detail: clipExcerpt(
        current.excerpt && current.excerpt.trim().toLowerCase() !== current.title.trim().toLowerCase()
          ? current.excerpt
          : current.ai_summary || current.title,
        180
      ),
      publisher: current.publisher_name,
      url: current.canonical_url,
      isCurrent: true,
    },
  ];

  return {
    strictQueryUsed,
    matchedCount: chronologicalPast.length,
    backgroundSummary: summaryParts.join(' '),
    timeline,
  };
}

const BROWSER_FETCH_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-IN,en;q=0.9',
};

const NOISE_UI_LINE_PATTERN =
  /\b(cookie|cookies|sign in|log in|login|subscribe|subscription|cart|navigation|click the|download our|download the|contact us|whatsapp|terms of service|privacy policy|all rights reserved|follow us|newsletter|advertisement|javascript|enable js|story continues below|go ad lite|refined e-paper|bookmark stories|dh file photo|file photo|file image|representative image|choose another country|shop online|local time|related stories|also read|read more|view from india looking at world affairs|delivering global journalism|followers\s*•|stands as one of|most trusted english news|fastest-growing.*news platform|breaking news portal)\b/i;

const CODE_OR_BREADCRUMB_LINE_PATTERN =
  /([{}();]=|=>|\?\s*['"][\w-]+['"]|\btext-green\b|\btext-red\b|^home[A-Z][a-z]+|^\d{2}\/\d{2}\/\d{2,4}\s*\||^(?:published|last updated|updated)\b\s*[:|]?|^(?:by|correspondent)\s+[A-Z][\w .'-]{2,40}\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2})/i;

function normalizeCompareText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function isDuplicateOrHeadlineEcho(candidate: string, title?: string, existing: string[] = []): boolean {
  const normCand = normalizeCompareText(candidate);
  if (!normCand || normCand.length < 18) return true;

  if (title) {
    const normTitle = normalizeCompareText(title);
    if (
      normCand === normTitle ||
      normCand.startsWith(normTitle) ||
      normTitle.startsWith(normCand)
    ) {
      return true;
    }
    const candWords = normCand.split(' ').filter((w) => w.length >= 3);
    const titleWords = new Set(normTitle.split(' ').filter((w) => w.length >= 3));
    if (candWords.length > 0 && candWords.length <= titleWords.size + 4) {
      const overlap = candWords.filter((w) => titleWords.has(w)).length;
      if (overlap / Math.max(candWords.length, 1) >= 0.85) return true;
    }
  }

  for (const prev of existing) {
    const normPrev = normalizeCompareText(prev);
    if (!normPrev) continue;
    if (
      normCand === normPrev ||
      normPrev.includes(normCand.slice(0, 42)) ||
      normCand.includes(normPrev.slice(0, 42))
    ) {
      return true;
    }
  }
  return false;
}

function trimIncompleteEnding(text: string): string {
  const clean = text
    .replace(/\s+/g, ' ')
    .replace(/\b(?:under|on|in|at|by|for|with|from)\s+[a-z]$/i, '')
    .trim();
  if (!clean) return '';
  if (!clean.endsWith('...') && !clean.endsWith('…')) return clean;
  const withoutEllipsis = clean.slice(0, clean.endsWith('...') ? -3 : -1).trim();
  const lastSentenceEnd = Math.max(
    withoutEllipsis.lastIndexOf('.'),
    withoutEllipsis.lastIndexOf('!'),
    withoutEllipsis.lastIndexOf('?')
  );
  if (lastSentenceEnd >= 45) {
    return withoutEllipsis.slice(0, lastSentenceEnd + 1).trim();
  }
  const lastSpace = withoutEllipsis.lastIndexOf(' ');
  return lastSpace > 20 ? `${withoutEllipsis.slice(0, lastSpace).trim()}...` : clean;
}

export function extractCleanHtmlSummary(
  html: string,
  title?: string
): {
  summary: string | null;
  highlights: string[];
} {
  const metaMatches = [
    html.match(/<meta[^>]+(?:property=["']og:description["']|name=["']description["']|name=["']twitter:description["'])[^>]+content=["']([^"']{20,800})["']/i)?.[1],
    html.match(/<meta[^>]+content=["']([^"']{20,800})["'][^>]+(?:property=["']og:description["']|name=["']description["']|name=["']twitter:description["'])/i)?.[1],
  ]
    .map((v) => (v ? stripHtmlAndDecode(v) : ''))
    .filter(
      (v) =>
        v.length >= 28 &&
        !NOISE_UI_LINE_PATTERN.test(v) &&
        !CODE_OR_BREADCRUMB_LINE_PATTERN.test(v) &&
        !isDuplicateOrHeadlineEcho(v, title)
    );

  let ldDesc = '';
  const ldMatches = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ldMatches.slice(0, 3)) {
    try {
      const parsed = JSON.parse(m[1]) as Record<string, unknown> | Array<Record<string, unknown>>;
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const obj of items) {
        if (typeof obj.description === 'string') {
          const decoded = stripHtmlAndDecode(obj.description);
          if (
            decoded.length > ldDesc.length &&
            !NOISE_UI_LINE_PATTERN.test(decoded) &&
            !isDuplicateOrHeadlineEcho(decoded, title)
          ) {
            ldDesc = decoded;
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  // Strip non-editorial chrome (scripts, templates, navbars, headers, footers, asides) before scanning <p>
  const strippedHtml = html.replace(
    /<(script|style|noscript|template|svg|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi,
    ' '
  );
  const pMatches = [...strippedHtml.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)];
  const leadParas: string[] = [];
  for (const pm of pMatches) {
    const clean = stripHtmlAndDecode(pm[1]);
    if (clean.length < 55 || clean.length > 440) continue;
    if (clean.split(/\s+/).length < 8) continue;
    if (NOISE_UI_LINE_PATTERN.test(clean) || CODE_OR_BREADCRUMB_LINE_PATTERN.test(clean)) continue;
    if (isDuplicateOrHeadlineEcho(clean, title, leadParas)) continue;
    leadParas.push(trimIncompleteEnding(clean));
    if (leadParas.length >= 3) break;
  }

  const bestMeta = (ldDesc.length > (metaMatches[0]?.length ?? 0) ? ldDesc : metaMatches[0]) || '';
  const highlights: string[] = [];
  if (bestMeta) highlights.push(clipExcerpt(trimIncompleteEnding(bestMeta), 240));
  for (const p of leadParas) {
    if (!isDuplicateOrHeadlineEcho(p, title, highlights) && highlights.length < 3) {
      highlights.push(clipExcerpt(p, 240));
    }
  }

  const summarySource =
    bestMeta && leadParas.length > 0 && !isDuplicateOrHeadlineEcho(leadParas[0], undefined, [bestMeta])
      ? `${trimIncompleteEnding(bestMeta)} ${leadParas[0]}`
      : bestMeta || leadParas.slice(0, 2).join(' ');

  return {
    summary: summarySource ? clipExcerpt(trimIncompleteEnding(summarySource), 620) : null,
    highlights,
  };
}

export function cleanRagSnippetLines(text: string, title?: string): string[] {
  const rawLines = text.split(/\r?\n+/);
  const titleTokens = title ? extractStrictStoryTokens(title) : [];
  const candidates: Array<{ line: string; overlap: number; idx: number }> = [];
  const keptLines: string[] = [];

  for (let idx = 0; idx < rawLines.length; idx += 1) {
    const clean = trimIncompleteEnding(stripHtmlAndDecode(rawLines[idx]));
    if (clean.length < 45 || clean.length > 360) continue;
    if (clean.split(/\s+/).length < 7) continue;
    if (NOISE_UI_LINE_PATTERN.test(clean) || CODE_OR_BREADCRUMB_LINE_PATTERN.test(clean)) continue;
    if (/^[A-Z0-9\s|/:.-]+$/.test(clean)) continue;
    if (/\s\|\s.*\s\|\s/.test(clean)) continue;
    if (isDuplicateOrHeadlineEcho(clean, title, keptLines)) continue;

    const lineTokens = new Set(extractStrictStoryTokens(clean));
    const overlap = titleTokens.filter((t) => lineTokens.has(t)).length;
    keptLines.push(clean);
    candidates.push({ line: clipExcerpt(clean, 240), overlap, idx });
  }

  // Prefer headline-relevant body sentences when available, avoiding off-topic sidebar links
  if (titleTokens.length >= 2) {
    const relevant = candidates.filter((c) => c.overlap >= 1);
    if (relevant.length > 0) {
      return relevant
        .sort((a, b) => b.overlap - a.overlap || a.idx - b.idx)
        .slice(0, 3)
        .sort((a, b) => a.idx - b.idx)
        .map((c) => c.line);
    }
  }

  return candidates.slice(0, 3).map((c) => c.line);
}

const ENTITY_COMMON_STOPWORDS = new Set([
  'only', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'after', 'before', 'amid', 'over', 'under', 'near', 'into', 'from', 'with', 'why', 'how',
  'when', 'where', 'what', 'which', 'who', 'check', 'watch', 'read', 'first', 'new',
  'latest', 'today', 'tomorrow', 'yesterday', 'report', 'news', 'breaking', 'live',
  'update', 'updates', 'state', 'district', 'city', 'town', 'national', 'central',
  'centre', 'center', 'local', 'global', 'india', 'indian', 'government', 'govt', 'police',
  'committee', 'probe', 'forms', 'mine', 'explosion', 'high', 'level', 'youth', 'youths',
  'friends', 'juvenile', 'tractor', 'bike', 'motorcycle', 'rams', 'killed', 'dies', 'dead',
  'crash', 'accident', 'road', 'highway', 'jeans', 'units', 'murder', 'convict', 'serving',
  'life', 'sentence', 'racket', 'baby', 'selling', 'suffers', 'sizzle', 'raises', 'dips',
  'concerns', 'legal', 'age', 'low', 'heavy', 'dense', 'likely', 'expected', 'amidst',
  'soaring', 'meat', 'prices', 'christmas', 'year', 'club', 'original', 'red', 'devils',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'monday', 'tuesday', 'wednesday',
  'thursday', 'friday', 'saturday', 'sunday',
]);

const WIKI_ENTERTAINMENT_DISAMBIGUATION =
  /\b(rapper|musician|singer|songwriter|album|song|soundtrack|film|movie|television series|tv series|sitcom|web series|video game|fashion brand|clothing brand|denim|comic|fictional character|band|motorcycle club|art centre|performing arts)\b/i;

export function extractEntityQueryCandidates(title: string): string[] {
  const cleaned = stripHtmlAndDecode(title);
  const wordsInTitle = cleaned.split(/\s+/).filter(Boolean);
  const capRatio =
    wordsInTitle.length > 0
      ? wordsInTitle.filter((w) => /^[A-Z]/.test(w)).length / wordsInTitle.length
      : 0;
  const isTitleCaseHeadline = wordsInTitle.length >= 5 && capRatio >= 0.65;

  const candidates: string[] = [];
  const seen = new Set<string>();
  const addCandidate = (term: string) => {
    const t = term.trim();
    const low = t.toLowerCase();
    if (!t || low.length < 3 || ENTITY_COMMON_STOPWORDS.has(low) || seen.has(low)) return;
    seen.add(low);
    candidates.push(t);
  };

  // 1. Multi-word Proper Noun sequences (skip arbitrary Title Case headlines to prevent false multi-word phrases)
  if (!isTitleCaseHeadline) {
    const phraseMatches = cleaned.match(/\b[A-Z][a-zA-Z0-9']+(?:\s+(?:of|in|for|the|[A-Z][a-zA-Z0-9']+)){1,3}\b/g) ?? [];
    for (const phrase of phraseMatches) {
      const words = phrase.split(/\s+/).filter((w) => !ENTITY_COMMON_STOPWORDS.has(w.toLowerCase()));
      if (words.length >= 2) {
        addCandidate(phrase);
      }
    }
  }

  // 2. Standalone Acronyms (RBI, KSPCB, IMD, AQI, SEBI, ISRO) & Non-headline-opener Proper Nouns (Ballari, Kampli, Gangawati)
  const wordMatches = [...cleaned.matchAll(/\b([A-Z]{2,8}|[A-Z][a-z]{3,})\b/g)];
  for (let i = 0; i < wordMatches.length; i += 1) {
    const token = wordMatches[i][1];
    const matchIndex = wordMatches[i].index ?? 0;
    if (/^[A-Z]{2,8}$/.test(token)) {
      addCandidate(token);
      continue;
    }
    const isFirstWord = matchIndex <= 2;
    if (ENTITY_COMMON_STOPWORDS.has(token.toLowerCase())) continue;
    if (isFirstWord && /(s|ing|ed)$/.test(token)) continue;
    addCandidate(token);
  }

  return candidates.slice(0, 4);
}

export async function fetchWikipediaBackground(
  title: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ title: string; description?: string; extract: string; url: string } | null> {
  const entityTerms = extractEntityQueryCandidates(title);
  if (entityTerms.length === 0) return null;

  const isEntertainmentHeadline = /\b(film|cinema|movie|actor|actress|singer|rapper|music|album|song|fashion|brand)\b/i.test(title);
  const headers = { 'User-Agent': 'NexisNews/1.0 (https://nexisnews.app)' };
  const normPhonetic = (s: string) => s.toLowerCase().replace(/w/g, 'v').replace(/ph/g, 'f');

  const tryLookup = async (queryText: string) => {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(queryText)}&srlimit=3&format=json&origin=*`;
    const searchRes = await fetchImpl(searchUrl, {
      headers,
      signal: AbortSignal.timeout(3500),
    });
    if (!searchRes.ok) return null;
    const searchData = (await searchRes.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const hits = searchData.query?.search ?? [];

    for (const hit of hits.slice(0, 2)) {
      const bestTitle = hit?.title;
      if (!bestTitle) continue;

      const sumRes = await fetchImpl(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(bestTitle.replace(/ /g, '_'))}`,
        { headers, signal: AbortSignal.timeout(3500) }
      );
      if (!sumRes.ok) continue;
      const sumJson = (await sumRes.json()) as {
        type?: string;
        title?: string;
        description?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (sumJson.type === 'disambiguation' || !sumJson.extract) continue;

      const desc = sumJson.description ?? '';
      if (!isEntertainmentHeadline && WIKI_ENTERTAINMENT_DISAMBIGUATION.test(`${bestTitle} ${desc}`)) {
        continue;
      }

      const leadHay = `${sumJson.title ?? ''} ${sumJson.extract.slice(0, 200)}`.toLowerCase();
      const leadPhonetic = normPhonetic(leadHay);
      const queryToks = queryText
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !ENTITY_COMMON_STOPWORDS.has(w));
      const matched = queryToks.some(
        (tok) => leadHay.includes(tok) || (tok.length >= 5 && leadPhonetic.includes(normPhonetic(tok)))
      );
      if (!matched) continue;

      return {
        title: sumJson.title ?? bestTitle,
        description: sumJson.description,
        extract: clipExcerpt(sumJson.extract, 340),
        url: sumJson.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(bestTitle.replace(/ /g, '_'))}`,
      };
    }

    return null;
  };

  try {
    for (const term of entityTerms) {
      const hit = await tryLookup(term);
      if (hit) return hit;
    }
    return null;
  } catch {
    return null;
  }
}

function matchesPrimaryEntityAnchors(candidateText: string, articleTitle: string): boolean {
  const anchors = extractEntityQueryCandidates(articleTitle);
  if (anchors.length === 0) return true;
  const normPhonetic = (s: string) => s.toLowerCase().replace(/w/g, 'v').replace(/ph/g, 'f');
  const hayLower = candidateText.toLowerCase();
  const hayPhonetic = normPhonetic(hayLower);

  return anchors.every((anchor) => {
    const tokens = anchor
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !ENTITY_COMMON_STOPWORDS.has(w));
    if (tokens.length === 0) return true;
    return tokens.every(
      (tok) => hayLower.includes(tok) || (tok.length >= 5 && hayPhonetic.includes(normPhonetic(tok)))
    );
  });
}

function scoreRagItemMatch(
  item: { metadata?: { title?: string; description?: string; url?: string }; text?: string },
  title: string,
  cleanDomain: string
): number {
  const titleToks = extractStrictStoryTokens(title);
  if (titleToks.length === 0) return 0;

  const itemTitleNorm = normalizeCompareText(item.metadata?.title ?? '');
  const articleTitleNorm = normalizeCompareText(title);
  if (itemTitleNorm && itemTitleNorm === articleTitleNorm) return 100;

  const hay = `${item.metadata?.title ?? ''} ${item.metadata?.url ?? ''} ${item.metadata?.description ?? ''}`.toLowerCase();
  if (!matchesPrimaryEntityAnchors(hay, title)) return 0;

  const overlap = titleToks.filter((t) => hay.includes(t)).length;
  const domainMatch = cleanDomain && (item.metadata?.url ?? '').toLowerCase().includes(cleanDomain.toLowerCase()) ? 15 : 0;
  return overlap * 18 + domainMatch;
}

async function runApifyRagLookup(
  article: {
    canonical_url: string;
    publisher_domain?: string;
    publisher_name?: string;
    title: string;
  },
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch
): Promise<{
  resolvedSourceUrl: string | null;
  sourceSummary: string | null;
  sourceHighlights: string[];
}> {
  const apiKey = env.APIFY_API_KEY?.trim();
  if (!apiKey) {
    return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
  }

  const cleanDomain =
    article.publisher_domain && !article.publisher_domain.includes('google.com')
      ? article.publisher_domain
      : '';
  const ragQuery = cleanDomain
    ? `${article.title} site:${cleanDomain} -inurl:/tags/ -inurl:/tag/ -inurl:/topic/`
    : `${article.title} ${article.publisher_name ?? ''}`.trim();

  try {
    const res = await fetchImpl(
      'https://api.apify.com/v2/acts/apify~rag-web-browser/run-sync-get-dataset-items?clean=1&format=json',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: ragQuery,
          maxResults: 2,
          outputFormats: ['text'],
          scrapingTool: 'raw-http',
          requestTimeoutSecs: 14,
        }),
        signal: AbortSignal.timeout(38000),
      }
    );
    if (!res.ok) {
      return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
    }

    const items = (await res.json()) as Array<{
      metadata?: { title?: string; description?: string; url?: string };
      text?: string;
    }>;
    if (!Array.isArray(items) || items.length === 0) {
      return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
    }

    const scored = items
      .map((item) => ({ item, score: scoreRagItemMatch(item, article.title, cleanDomain) }))
      .filter((entry) => entry.score >= 25)
      .sort((a, b) => b.score - a.score);

    const best = scored[0]?.item ?? null;
    if (!best) {
      return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
    }

    const rawDesc = best.metadata?.description
      ? trimIncompleteEnding(stripHtmlAndDecode(best.metadata.description))
      : '';
    const metaDesc =
      rawDesc && !NOISE_UI_LINE_PATTERN.test(rawDesc) && !isDuplicateOrHeadlineEcho(rawDesc, article.title)
        ? rawDesc
        : '';

    const textLines = cleanRagSnippetLines(best.text ?? '', article.title);
    const highlights: string[] = [];
    if (metaDesc) highlights.push(clipExcerpt(metaDesc, 240));
    for (const line of textLines) {
      if (!isDuplicateOrHeadlineEcho(line, article.title, highlights) && highlights.length < 3) {
        highlights.push(line);
      }
    }

    const combinedSummary = metaDesc
      ? textLines[0] && !isDuplicateOrHeadlineEcho(textLines[0], article.title, [metaDesc])
        ? `${metaDesc} ${textLines[0]}`
        : metaDesc
      : textLines.slice(0, 2).join(' ');

    return {
      resolvedSourceUrl: best.metadata?.url ?? null,
      sourceSummary: combinedSummary ? clipExcerpt(trimIncompleteEnding(combinedSummary), 620) : null,
      sourceHighlights: highlights,
    };
  } catch {
    return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
  }
}

async function tryDirectHtmlFetch(
  url: string,
  title: string,
  fetchImpl: typeof fetch
): Promise<{
  resolvedSourceUrl: string | null;
  sourceSummary: string | null;
  sourceHighlights: string[];
} | null> {
  try {
    const res = await fetchImpl(url, {
      headers: BROWSER_FETCH_HEADERS,
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const extracted = extractCleanHtmlSummary(html, title);
    if (!extracted.summary) return null;
    return {
      resolvedSourceUrl: res.url && res.url !== url ? res.url : url,
      sourceSummary: extracted.summary,
      sourceHighlights: extracted.highlights,
    };
  } catch {
    return null;
  }
}

async function resolveViaBingNewsHeadline(
  article: { title: string; publisher_domain?: string; publisher_name?: string },
  fetchImpl: typeof fetch
): Promise<{
  resolvedSourceUrl: string | null;
  sourceSummary: string | null;
  sourceHighlights: string[];
} | null> {
  const query = `${article.title} ${article.publisher_name ?? ''}`.trim();
  const bingHits = await fetchBingNewsSearchArticles(query, 5, fetchImpl);
  if (bingHits.length === 0) return null;

  const titleToks = extractStrictStoryTokens(article.title);
  const articleNorm = normalizeCompareText(article.title);

  const scored = bingHits
    .map((hit) => {
      const hitHay = `${hit.title} ${hit.excerpt} ${hit.canonical_url}`;
      if (!matchesPrimaryEntityAnchors(hitHay, article.title)) {
        return { hit, score: 0 };
      }
      const hitNorm = normalizeCompareText(hit.title);
      if (hitNorm === articleNorm) return { hit, score: 100 };
      const hitToks = new Set(extractStrictStoryTokens(hit.title));
      const overlap = titleToks.filter((t) => hitToks.has(t)).length;
      const ratio = titleToks.length > 0 ? overlap / titleToks.length : 0;
      const cleanDom =
        article.publisher_domain && !article.publisher_domain.includes('google.com')
          ? article.publisher_domain.toLowerCase()
          : '';
      const samePublisher = cleanDom ? hit.publisher_domain.toLowerCase().includes(cleanDom) : false;
      if (cleanDom && !samePublisher && ratio < 0.8) {
        return { hit, score: 0 };
      }
      return { hit, score: Math.round(ratio * 70) + (samePublisher ? 25 : 0) };
    })
    .filter((entry) => entry.score >= 60)
    .sort((a, b) => b.score - a.score);

  const best = scored[0]?.hit;
  if (!best) return null;

  // Try direct HTML fetch on the unwrapped canonical publisher URL first for richest metadata + leads
  if (best.canonical_url && !best.canonical_url.includes('news.google.com')) {
    const directRes = await tryDirectHtmlFetch(best.canonical_url, article.title, fetchImpl);
    if (directRes?.sourceSummary) {
      if (
        best.excerpt &&
        !isDuplicateOrHeadlineEcho(best.excerpt, article.title, [directRes.sourceSummary]) &&
        directRes.sourceHighlights.length < 3
      ) {
        directRes.sourceHighlights = [clipExcerpt(best.excerpt, 240), ...directRes.sourceHighlights].slice(0, 3);
      }
      return directRes;
    }
  }

  const bingExcerpt = trimIncompleteEnding(best.excerpt);
  if (bingExcerpt && !isDuplicateOrHeadlineEcho(bingExcerpt, article.title)) {
    const sentences = splitCleanSentences(bingExcerpt)
      .filter((s) => !isDuplicateOrHeadlineEcho(s, article.title))
      .slice(0, 3);
    return {
      resolvedSourceUrl: best.canonical_url || null,
      sourceSummary: clipExcerpt(bingExcerpt, 620),
      sourceHighlights: sentences.length > 0 ? sentences : [clipExcerpt(bingExcerpt, 240)],
    };
  }

  return null;
}

export async function fetchSourceEnrichment(
  article: {
    canonical_url: string;
    publisher_domain?: string;
    publisher_name?: string;
    title: string;
    excerpt: string;
  },
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<{
  resolvedSourceUrl: string | null;
  sourceSummary: string | null;
  sourceHighlights: string[];
  entityContext: { title: string; description?: string; extract: string; url: string } | null;
}> {
  const isGoogleStub = article.canonical_url.includes('news.google.com/rss/articles');
  const needsSourceText =
    article.excerpt.trim().length <= article.title.trim().length + 14;

  const wikiPromise = fetchWikipediaBackground(article.title, fetchImpl);

  const resolveSource = async (): Promise<{
    resolvedSourceUrl: string | null;
    sourceSummary: string | null;
    sourceHighlights: string[];
  }> => {
    if (!isGoogleStub) {
      const directHtml = await tryDirectHtmlFetch(article.canonical_url, article.title, fetchImpl);
      if (directHtml?.sourceSummary) {
        return {
          ...directHtml,
          resolvedSourceUrl:
            directHtml.resolvedSourceUrl && directHtml.resolvedSourceUrl !== article.canonical_url
              ? directHtml.resolvedSourceUrl
              : null,
        };
      }

      // Fast (<1s) Bing News fallback when publisher blocks direct HTTP (e.g. 403/404)
      const bingFallback = await resolveViaBingNewsHeadline(article, fetchImpl);
      if (bingFallback?.sourceSummary) return bingFallback;

      // Final fallback via Apify RAG when both direct HTML and Bing RSS lacked summary
      return await runApifyRagLookup(article, env, fetchImpl);
    }

    if (isGoogleStub) {
      // 1. Fast (<1s) Bing News RSS resolution for canonical publisher URL + lead excerpt
      const bingRes = await resolveViaBingNewsHeadline(article, fetchImpl);
      if (bingRes?.sourceSummary) return bingRes;

      // 2. Fall back to Apify RAG if Bing RSS didn't have the headline
      const isBulletCluster = article.excerpt.includes(' · ');
      if (needsSourceText || isBulletCluster) {
        const ragRes = await runApifyRagLookup(article, env, fetchImpl);
        if (ragRes.sourceSummary) return ragRes;
      }

      if (!needsSourceText && !isDuplicateOrHeadlineEcho(article.excerpt, article.title)) {
        const parts = article.excerpt
          .split(/\s*·\s*|\.\s+/)
          .map((p) => p.trim())
          .filter((p) => p.length >= 25 && !isDuplicateOrHeadlineEcho(p, article.title));
        return {
          resolvedSourceUrl: null,
          sourceSummary: clipExcerpt(article.excerpt, 620),
          sourceHighlights: parts.slice(0, 3),
        };
      }
    }

    return {
      resolvedSourceUrl: null,
      sourceSummary: null,
      sourceHighlights: [],
    };
  };

  const [sourceResult, entityContext] = await Promise.all([resolveSource(), wikiPromise]);
  return { ...sourceResult, entityContext };
}

export function deriveCrossSourceSummaryFallback(
  article: { title: string; excerpt: string; publisher_name: string },
  candidates: StoryPastCandidate[]
): {
  resolvedSourceUrl: string | null;
  sourceSummary: string | null;
  sourceHighlights: string[];
} {
  const titleTokens = extractStrictStoryTokens(article.title);
  if (titleTokens.length === 0) {
    return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
  }

  const scored = candidates
    .map((c) => {
      const candHay = `${c.title} ${c.excerpt}`;
      if (!matchesPrimaryEntityAnchors(candHay, article.title)) {
        return { c, score: 0, overlap: 0, hasRealText: false };
      }
      const cToks = new Set(extractStrictStoryTokens(c.title));
      const overlap = titleTokens.filter((t) => cToks.has(t)).length;
      const hasRealText =
        c.excerpt.trim().length > c.title.trim().length + 25 &&
        !isDuplicateOrHeadlineEcho(c.excerpt, c.title);
      return {
        c,
        score: overlap * 20 + (hasRealText ? 15 : 0) + (c.canonical_url.includes('news.google.com') ? 0 : 10),
        overlap,
        hasRealText,
      };
    })
    .filter((entry) => entry.overlap >= Math.min(2, titleTokens.length) && entry.hasRealText)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return { resolvedSourceUrl: null, sourceSummary: null, sourceHighlights: [] };
  }

  const top = scored[0].c;
  const highlights = scored
    .slice(0, 3)
    .map((s) => `${s.c.publisher_name}: ${clipExcerpt(s.c.excerpt, 200)}`);

  return {
    resolvedSourceUrl: !top.canonical_url.includes('news.google.com/rss/articles')
      ? top.canonical_url
      : null,
    sourceSummary: clipExcerpt(top.excerpt, 620),
    sourceHighlights: highlights,
  };
}

export type KarnatakaLiveTopic = 'all' | 'politics' | 'cricket' | 'civic' | 'business_tech';

const KARNATAKA_REGION_REGEX =
  /\b(karnataka|k['’]?taka|ktaka|bengaluru|bangalore|mysuru|mysore|hubballi|dharwad|mangaluru|mangalore|ballari|bellary|belagavi|kalaburagi|shivamogga|tumakuru|udupi|kodagu|nagarahole|koppal|gangawati|gangavati|kampli|raichur|bidar|hassan|mandya|davanagere|chikkamagaluru|vijayanagara|kolar|chitradurga|gadag|bagalkot|haveri|rcb|royal challengers|ksca|chinnaswamy|vidhana soudha|bbmp|kspcb|bescom|bmrc|namma metro|mekedatu|siddaramaiah|shivakumar|priyank kharge|vijayendra|kumaraswamy|yathindra)\b/i;

const KARNATAKA_CRICKET_REGEX =
  /\b(cricket|rcb|royal challengers|ranji|vijay hazare|syed mushtaq|ksca|chinnaswamy|bcci|ipl|wicket|innings|trophy|sportstar|cricbuzz|cricinfo|mayank agarwal|devdutt padikkal|manvanth|kl rahul|karun nair|prasidh krishna|under-15s|under-19|women's u15)\b/i;

const KARNATAKA_POLITICS_REGEX =
  /\b(cm|chief minister|congress|bjp|jd\(s\)|jds|mla|mlc|assembly|legislature|vidhana soudha|cabinet|election|poll|delimitation|quota|bill|anti-conversion|cow protection|caste|siddaramaiah|shivakumar|priyank|kharge|vijayendra|kumaraswamy|yathindra|govt|government|panchayat|political|minister)\b/i;

const KARNATAKA_CIVIC_WEATHER_REGEX =
  /\b(rain|weather|fog|imd|traffic|metro|namma metro|bmrc|bbmp|bescom|water|lake|elephant|tusker|wild|tiger|forest|road|highway|accident|police|crime|heat|sizzle|flood|drought|mekedatu|reservoir|tungabhadra|kaveri|aqi|pollution|hospital|rail|bus)\b/i;

export function isKarnatakaRelevantArticle(
  title: string,
  excerpt = '',
  topic: KarnatakaLiveTopic = 'all'
): boolean {
  const text = `${title} ${excerpt}`;
  if (!KARNATAKA_REGION_REGEX.test(text)) return false;
  if (topic === 'cricket') return KARNATAKA_CRICKET_REGEX.test(text);
  if (topic === 'politics') return KARNATAKA_POLITICS_REGEX.test(text);
  if (topic === 'civic') return KARNATAKA_CIVIC_WEATHER_REGEX.test(text);
  return true;
}

export function classifyKarnatakaTopicCategory(title: string, excerpt = ''): string {
  const text = `${title} ${excerpt}`;
  if (KARNATAKA_CRICKET_REGEX.test(text)) return 'Cricket & Sports';
  if (KARNATAKA_POLITICS_REGEX.test(text)) return 'Politics';
  if (KARNATAKA_CIVIC_WEATHER_REGEX.test(text)) return 'Civic & Weather';
  if (/\b(tech|startup|ai|semicon|semiconductor|factory|export|industry|investment|fund|adb|loan|crore|billion|million|airport|infra|infosys|wipro|biocon|ev)\b/i.test(text)) {
    return 'Business & Tech';
  }
  return 'Politics';
}

export async function fetchKarnatakaLiveNews(options: {
  topic?: KarnatakaLiveTopic;
  limit?: number;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  nowIso?: string;
} = {}): Promise<{
  articles: LiveSearchArticle[];
  todayCount: number;
  topic: KarnatakaLiveTopic;
}> {
  const topic: KarnatakaLiveTopic = options.topic ?? 'all';
  const limit = Math.min(Math.max(options.limit ?? 18, 4), 30);
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = Date.parse(options.nowIso ?? new Date().toISOString());

  const currentMonthYear = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(nowMs));

  const topicQueries: Record<KarnatakaLiveTopic, { google: string[]; bing: string[]; newsApiQuery: string }> = {
    all: {
      google: [
        'Karnataka news when:2d',
        'Karnataka politics Siddaramaiah OR Congress OR BJP when:2d',
        'Karnataka cricket OR RCB OR KSCA OR Chinnaswamy when:7d',
      ],
      bing: [
        `Karnataka news ${currentMonthYear}`,
        `Karnataka politics ${currentMonthYear}`,
        `Karnataka cricket RCB ${currentMonthYear}`,
      ],
      newsApiQuery: 'Karnataka OR Bengaluru',
    },
    politics: {
      google: [
        'Karnataka politics Vidhana Soudha Siddaramaiah Congress BJP when:3d',
        'Karnataka government cabinet assembly when:3d',
      ],
      bing: [`Karnataka politics ${currentMonthYear}`],
      newsApiQuery: 'Karnataka politics OR Siddaramaiah OR Shivakumar',
    },
    cricket: {
      google: [
        'Karnataka cricket OR RCB OR KSCA OR Ranji OR Chinnaswamy when:7d',
      ],
      bing: [`Karnataka cricket RCB ${currentMonthYear}`],
      newsApiQuery: 'Karnataka cricket OR RCB OR Chinnaswamy',
    },
    civic: {
      google: [
        'Karnataka rain OR weather OR Bengaluru traffic OR Mysuru OR Ballari OR Mangaluru when:3d',
      ],
      bing: [`Bengaluru Karnataka civic weather ${currentMonthYear}`],
      newsApiQuery: 'Bengaluru OR Karnataka weather OR Mysuru',
    },
    business_tech: {
      google: [
        'Bengaluru Karnataka tech OR startup OR investment OR semiconductor OR industry when:4d',
      ],
      bing: [`Bengaluru Karnataka industry startup tech ${currentMonthYear}`],
      newsApiQuery: 'Bengaluru tech OR Karnataka industry',
    },
  };

  const plan = topicQueries[topic];
  const collectedAt = new Date(nowMs).toISOString();
  const tasks: Array<Promise<LiveSearchArticle[]>> = [];

  // Prefer direct-URL rich-excerpt providers first (Bing + GNews/NewsData), then Google News RSS
  for (const bq of plan.bing) {
    tasks.push(fetchBingNewsSearchArticles(bq, 8, fetchImpl));
  }

  const gnewsKey = env.GNEWS_API_KEY?.trim();
  if (gnewsKey) {
    const gnSrc: IngestSourceConfig = {
      id: 'gnews-karnataka',
      slug: 'gnews-india',
      name: 'GNews India',
      provider_type: 'api',
      provider_name: 'gnews',
      feed_url: null,
      region_focus: 'india',
      category_default: 'Policy',
    };
    tasks.push(
      fetchImpl(
        `https://gnews.io/api/v4/search?q=${encodeURIComponent(plan.newsApiQuery)}&lang=en&max=6&apikey=${encodeURIComponent(gnewsKey)}`,
        { signal: AbortSignal.timeout(5500) }
      )
        .then(async (res) => {
          if (!res.ok) return [];
          const payload: unknown = await res.json();
          return extractArticlesArray(payload)
            .map((r) => buildCandidate(gnSrc, collectedAt, { ...r, allowAnyScope: true, excerptMaxLen: 460 }))
            .filter((x): x is IngestCandidate => x !== null)
            .map((c, idx) => candidateToSearchArticle(c, idx, 'ka-gn'));
        })
        .catch(() => [])
    );
  }

  const newsdataKey = env.NEWSDATA_API_KEY?.trim();
  if (newsdataKey) {
    const ndSrc: IngestSourceConfig = {
      id: 'newsdata-karnataka',
      slug: 'newsdata-india',
      name: 'NewsData.io India',
      provider_type: 'api',
      provider_name: 'newsdata',
      feed_url: null,
      region_focus: 'india',
      category_default: 'Policy',
    };
    tasks.push(
      fetchImpl(
        `https://newsdata.io/api/1/latest?language=en&q=${encodeURIComponent(plan.newsApiQuery)}&size=6&apikey=${encodeURIComponent(newsdataKey)}`,
        { signal: AbortSignal.timeout(5500) }
      )
        .then(async (res) => {
          if (!res.ok) return [];
          const payload = (await res.json()) as Record<string, unknown>;
          const rows = Array.isArray(payload.results) ? payload.results : [];
          return (rows as Array<Record<string, unknown>>)
            .map((r) =>
              buildCandidate(ndSrc, collectedAt, {
                canonicalUrl: String(r.link ?? ''),
                title: String(r.title ?? ''),
                rawExcerpt: String(r.description ?? ''),
                rawDate: r.pubDate,
                publisherName: String(r.source_name ?? r.source_id ?? ''),
                allowAnyScope: true,
                excerptMaxLen: 460,
              })
            )
            .filter((x): x is IngestCandidate => x !== null)
            .map((c, idx) => candidateToSearchArticle(c, idx, 'ka-nd'));
        })
        .catch(() => [])
    );
  }

  for (const gq of plan.google) {
    tasks.push(fetchGoogleNewsSearchArticles(gq, 10, fetchImpl));
  }

  const settled = await Promise.all(tasks);
  const merged = mergeDeduplicatedLiveBatches(settled);

  // Filter strictly to Karnataka coverage and exclude stale archive results (>21 days old)
  const relevant = merged.filter((item) => {
    if (!isKarnatakaRelevantArticle(item.title, item.excerpt, topic)) return false;
    const pubMs = Date.parse(item.published_at);
    if (!Number.isNaN(pubMs) && nowMs - pubMs > 21 * 86_400_000) return false;
    return true;
  });

  // Prioritize today's & live coverage (<24h first, then <72h, then direct URLs)
  const sorted = relevant
    .map((item) => {
      const pubMs = Date.parse(item.published_at);
      const ageHours = Number.isNaN(pubMs) ? 999 : Math.max(0, (nowMs - pubMs) / 3_600_000);
      const isToday = ageHours <= 24;
      const isRecent = ageHours <= 72;
      const hasDirectUrl = !item.canonical_url.includes('news.google.com/rss/articles');
      const rankScore =
        (isToday ? 1000 : isRecent ? 400 : 0) +
        (hasDirectUrl ? 60 : 0) -
        Math.min(ageHours, 500);
      return {
        item: {
          ...item,
          region_scope: 'india' as const,
          category: classifyKarnatakaTopicCategory(item.title, item.excerpt),
        },
        rankScore,
        isToday,
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore || Date.parse(b.item.published_at) - Date.parse(a.item.published_at));

  const topItems = sorted.slice(0, limit);
  const enriched = await preEnrichDirectSearchArticles(
    topItems.map((entry) => entry.item),
    fetchImpl,
    6
  );

  // Re-apply regional category after any excerpt enrichment
  const finalArticles = enriched.map((item) => ({
    ...item,
    category: classifyKarnatakaTopicCategory(item.title, item.excerpt),
  }));

  const todayCount = finalArticles.filter((a) => {
    const pubMs = Date.parse(a.published_at);
    return !Number.isNaN(pubMs) && nowMs - pubMs <= 24 * 3_600_000;
  }).length;

  return {
    articles: finalArticles,
    todayCount,
    topic,
  };
}
