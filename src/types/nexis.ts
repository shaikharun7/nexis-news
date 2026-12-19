export type RegionScope = 'india' | 'global_india_impact';

export type WorkspaceTab = 'feed' | 'karnataka' | 'global_impact' | 'clusters';

export type KarnatakaTopic =
  | 'all'
  | 'politics'
  | 'cricket'
  | 'civic'
  | 'business_tech';

export type NewsCategory =
  | 'All'
  | 'Policy'
  | 'Economy'
  | 'Tech & AI'
  | 'Markets'
  | 'Geopolitics'
  | 'Defence';

export interface ArticleCitation {
  publisher: string;
  url: string;
}

export interface NexisArticle {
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
  region_scope: RegionScope;
  category: string;
  india_impact_score: number;
  india_impact_label: string;
  ai_summary: string | null;
  ai_key_takeaways: string[];
  ai_india_impact_analysis: string | null;
  ai_citations: ArticleCitation[];
  ai_generated: boolean;
  ai_model: string | null;
  published_at: string;
  collected_at: string;
  similarity?: number;
}

export interface NexisSource {
  id: string;
  slug: string;
  name: string;
  provider_type: 'api' | 'rss';
  provider_name: 'newsdata' | 'gnews' | 'newsapi' | 'serpapi' | 'apify' | 'rss';
  feed_url: string | null;
  homepage_url: string;
  region_focus: 'india' | 'global';
  category_default: string;
  reliability_tier: 'verified' | 'wire' | 'official';
  is_active: boolean;
  last_fetched_at: string | null;
}

export interface NexisCluster {
  id: string;
  cluster_key: string;
  headline: string;
  india_angle_summary: string | null;
  impact_level: 'High' | 'Moderate' | 'Direct Policy' | 'Watchlist' | string;
  impact_sectors: string[];
  category: string;
  source_count: number;
  first_published_at: string;
  last_updated_at: string;
}

export interface IngestionRun {
  id: string;
  pipeline_name: string;
  provider: string;
  fetched_count: number;
  inserted_count: number;
  clustered_count: number;
  status: string;
  started_at: string;
  completed_at: string | null;
}

export interface StoryTimelineEntry {
  timestamp: string;
  title: string;
  detail: string;
  publisher: string;
  url: string;
  isCurrent: boolean;
}

export interface StoryEntityContext {
  title: string;
  description?: string;
  extract: string;
  url: string;
}

export interface StoryPastContext {
  strictQueryUsed: string;
  resolvedSourceUrl: string | null;
  sourceSummary: string | null;
  sourceHighlights: string[];
  entityContext: StoryEntityContext | null;
  matchedCount: number;
  backgroundSummary: string;
  timeline: StoryTimelineEntry[];
}
