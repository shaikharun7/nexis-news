export type NewsScope = 'all' | 'india' | 'global_india_impact';

export type NewsCategory =
  | 'All'
  | 'Policy'
  | 'Tech & AI'
  | 'Economy'
  | 'Markets'
  | 'Geopolitics'
  | 'Technology'
  | 'Society'
  | 'Defense';

export type KarnatakaTopic = 'all' | 'politics' | 'cricket' | 'civic' | 'business_tech';

export interface NexisArticle {
  id: string;
  clusterId?: string | null;
  title: string;
  sourceName: string;
  publisherDomain: string;
  canonicalUrl: string;
  category: string;
  scope: 'india' | 'global_india_impact';
  cardExcerpt: string;
  detailExcerpt: string;
  publishedAt: string;
  collectedAt: string;
  aiSummary: string | null;
  impactScore: number;
  impactReason: string;
  keyTakeaways: string[];
  matchScore: number | null;
  providers: string[];
  isKarnataka: boolean;
}

export interface NexisCluster {
  id: string;
  clusterTitle: string;
  category: string;
  scope: string;
  articleCount: number;
  indiaImpactScore: number;
  impactReason: string;
  summaryText: string;
  takeaways: string[];
  sourceDomains: string[];
  updatedAt: string;
}

export interface TimelineEvent {
  timestamp: string;
  title: string;
  detail: string;
  publisher: string;
  url: string;
  isCurrent: boolean;
}

export interface EntityContextCard {
  title: string;
  description?: string;
  extract: string;
  url: string;
}

export interface StoryPastContext {
  strictQueryUsed: string;
  matchedCount: number;
  backgroundSummary: string;
  resolvedSourceUrl: string;
  sourceSummary: string;
  sourceHighlights: string[];
  entityContext: EntityContextCard | null;
  timeline: TimelineEvent[];
}

export interface ProviderHealth {
  newsdata: boolean;
  gnews: boolean;
  serpapi: boolean;
  apify: boolean;
  rss: boolean;
  aiGateway: boolean;
}

export interface HealthSnapshot {
  status: string;
  service: string;
  edgeTimestamp: string;
  providers: ProviderHealth;
}

export const CARD_EXCERPT_MAX = 140;
export const DETAIL_EXCERPT_MAX = 300;

export function stripHtmlAndCollapse(raw?: string | null): string {
  if (!raw) return '';
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clampExcerpt(raw: string | null | undefined, maxLen: number): string {
  const clean = stripHtmlAndCollapse(raw);
  if (!clean) return 'Published brief from primary source. Open canonical article to read more.';
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cutoff = lastSpace > Math.floor(maxLen * 0.6) ? lastSpace : maxLen - 1;
  return `${clean.slice(0, cutoff).trimEnd()}…`;
}

export function extractClusterSearchQuery(cluster: NexisCluster): string {
  const firstClause = cluster.clusterTitle.split(/[,:&;|—-]/)[0] ?? cluster.clusterTitle;
  const stop = new Set([
    'india',
    'indian',
    'global',
    'union',
    'national',
    'state',
    'over',
    'amid',
    'into',
    'with',
    'for',
    'the',
    'and',
    'new',
    'major',
  ]);
  const words = firstClause
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z0-9-]/g, ''))
    .filter((w) => w.length >= 4 && !stop.has(w.toLowerCase()));
  if (words[0]) return words[0];

  const sector = cluster.takeaways.find((t) => stripHtmlAndCollapse(t).length >= 4);
  if (sector) {
    return sector.split(/[\s&]+/).find((w) => w.length >= 4) ?? sector;
  }
  return cluster.category;
}

export function isRedundantExcerpt(title: string, excerpt: string): boolean {
  const normTitle = stripHtmlAndCollapse(title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const normExcerpt = stripHtmlAndCollapse(excerpt).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (!normExcerpt) return true;
  if (normTitle === normExcerpt) return true;
  if (normExcerpt.length <= normTitle.length + 8 && normExcerpt.startsWith(normTitle)) return true;
  return false;
}

export function normalizeWorkerCluster(raw: Record<string, unknown>): NexisCluster {
  const title = stripHtmlAndCollapse(
    String(raw.headline ?? raw.cluster_title ?? raw.title ?? 'Developing Intelligence Cluster')
  );
  const impactSummary = stripHtmlAndCollapse(
    String(raw.india_angle_summary ?? raw.impact_reason ?? raw.summary_text ?? '')
  );
  const impactLevel = stripHtmlAndCollapse(String(raw.impact_level ?? ''));
  const sectors = Array.isArray(raw.impact_sectors)
    ? raw.impact_sectors.map((s) => stripHtmlAndCollapse(String(s))).filter(Boolean)
    : [];
  const rawScore = Number(raw.india_impact_score);
  const derivedScore = Number.isFinite(rawScore)
    ? rawScore
    : impactLevel === 'High'
      ? 90
      : impactLevel === 'Direct Policy'
        ? 86
        : 78;

  return {
    id: String(raw.id ?? raw.cluster_key ?? Math.random()),
    clusterTitle: title,
    category: stripHtmlAndCollapse(String(raw.category ?? 'Policy')) || 'Policy',
    scope: String(raw.scope ?? 'india'),
    articleCount: Number(raw.source_count ?? raw.article_count ?? 1),
    indiaImpactScore: derivedScore,
    impactReason: impactSummary,
    summaryText: impactSummary,
    takeaways: sectors,
    sourceDomains: Array.isArray(raw.source_domains)
      ? raw.source_domains.map((s) => String(s))
      : [],
    updatedAt: String(raw.last_updated_at ?? raw.updated_at ?? new Date().toISOString()),
  };
}

export function normalizeWorkerArticle(raw: Record<string, unknown>): NexisArticle {
  const title = stripHtmlAndCollapse(String(raw.title ?? '')) || 'Untitled intelligence brief';
  const sourceName =
    stripHtmlAndCollapse(String(raw.publisher_name ?? raw.source_name ?? 'Publisher')) || 'Publisher';
  const canonicalUrl = String(raw.canonical_url ?? raw.source_url ?? 'https://news.google.com');
  let publisherDomain = String(raw.publisher_domain ?? '');
  if (!publisherDomain) {
    try {
      publisherDomain = new URL(canonicalUrl).hostname.replace(/^www\./, '');
    } catch {
      publisherDomain = 'news.google.com';
    }
  }
  const rawExcerpt = String(raw.excerpt ?? raw.description ?? raw.ai_summary ?? title);
  const cardExcerpt = clampExcerpt(rawExcerpt, CARD_EXCERPT_MAX);
  const detailExcerpt = clampExcerpt(rawExcerpt, DETAIL_EXCERPT_MAX);
  const rawTakeaways = Array.isArray(raw.ai_key_takeaways)
    ? raw.ai_key_takeaways
    : Array.isArray(raw.ai_takeaways)
      ? raw.ai_takeaways
      : [];
  const takeaways = rawTakeaways
    .map((item) => stripHtmlAndCollapse(String(item)))
    .filter(Boolean)
    .slice(0, 4);

  const rawProviders = Array.isArray(raw.providers)
    ? raw.providers.map((p) => String(p))
    : typeof raw.provider_id === 'string' && raw.provider_id
      ? [raw.provider_id]
      : ['rss'];

  const rawScope = raw.region_scope ?? raw.scope;
  const scopeVal = rawScope === 'global_india_impact' ? 'global_india_impact' : 'india';
  const publishedAt = String(raw.published_at ?? new Date().toISOString());
  const collectedAt = String(raw.collected_at ?? publishedAt);
  const impactScore =
    typeof raw.india_impact_score === 'number'
      ? Math.round(raw.india_impact_score)
      : scopeVal === 'india'
        ? 84
        : 76;

  const similarity =
    typeof raw.similarity === 'number'
      ? Math.max(52, Math.min(99, Math.round(raw.similarity * 100)))
      : null;

  const hay = `${title} ${rawExcerpt} ${raw.category ?? ''}`.toLowerCase();
  const isKarnataka = Boolean(
    raw.is_karnataka ||
      /karnataka|bengaluru|bangalore|mysuru|mysore|hubballi|mangaluru|belagavi|kalaburagi|ballari|udupi|rcb|royal challengers|ksca|ranji/.test(
        hay
      )
  );

  return {
    id: String(raw.id ?? canonicalUrl),
    clusterId: raw.cluster_id ? String(raw.cluster_id) : null,
    title,
    sourceName,
    publisherDomain,
    canonicalUrl,
    category: stripHtmlAndCollapse(String(raw.category ?? 'Policy')) || 'Policy',
    scope: scopeVal,
    cardExcerpt,
    detailExcerpt,
    publishedAt,
    collectedAt,
    aiSummary: raw.ai_summary ? stripHtmlAndCollapse(String(raw.ai_summary)) : null,
    impactScore,
    impactReason:
      stripHtmlAndCollapse(
        String(raw.ai_india_impact_analysis ?? raw.impact_reason ?? '')
      ) ||
      (scopeVal === 'india'
        ? 'Direct Indian policy, civic, or market coverage.'
        : 'Global development assessed for potential impact on Indian trade, tech, or diplomacy.'),
    keyTakeaways:
      takeaways.length > 0
        ? takeaways
        : [
            `Reported by ${sourceName} (${publisherDomain}).`,
            cardExcerpt,
            'Verify primary reporting through the canonical publisher link.',
          ],
    matchScore: similarity,
    providers: rawProviders,
    isKarnataka,
  };
}

export function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Recent';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.max(0, Math.round(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatFullTimestamp(isoString?: string | null): string {
  if (!isoString) return 'Unavailable';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unavailable';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isWithin24Hours(isoString?: string | null): boolean {
  if (!isoString) return false;
  const ms = new Date(isoString).getTime();
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms <= 24 * 60 * 60 * 1000;
}
