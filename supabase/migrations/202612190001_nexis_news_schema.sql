-- Nexis News — India-First News Intelligence & Global Impact Schema
-- Extensions: pgvector (semantic search), pg_trgm (trigram fallback search), pgcrypto (UUIDs)

create extension if not exists vector with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- 1. News Providers & Publisher Sources (4 News APIs + RSS Feeds)
create table if not exists public.sources (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  provider_type text not null check (provider_type in ('api', 'rss')),
  provider_name text not null check (provider_name in ('newsdata', 'gnews', 'newsapi', 'brave', 'rss')),
  feed_url text,
  homepage_url text not null,
  logo_url text,
  region_focus text not null check (region_focus in ('india', 'global')),
  category_default text not null default 'Policy',
  reliability_tier text not null default 'verified' check (reliability_tier in ('verified', 'wire', 'official')),
  is_active boolean not null default true,
  last_fetched_at timestamptz,
  created_at timestamptz not null default now()
);

-- 2. Multi-Source Story Clusters (groups coverage of the same event across publishers)
create table if not exists public.story_clusters (
  id uuid primary key default gen_random_uuid(),
  cluster_key text unique not null,
  headline text not null,
  india_angle_summary text,
  impact_level text not null default 'Moderate' check (impact_level in ('High', 'Moderate', 'Direct Policy', 'Watchlist')),
  impact_sectors text[] not null default '{}',
  category text not null default 'Policy',
  source_count integer not null default 1,
  first_published_at timestamptz not null default now(),
  last_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 3. Articles (Metadata, Canonical URLs, Permitted Excerpts Only, Dual Timestamps)
-- Never store full article body text or unlicensed hotlinked raw images.
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources(id) on delete set null,
  cluster_id uuid references public.story_clusters(id) on delete set null,
  external_id text,
  canonical_url text unique not null,
  title text not null,
  excerpt text not null default '' check (char_length(excerpt) <= 500),
  author text,
  publisher_name text not null,
  publisher_domain text not null,
  publisher_logo_url text,
  region_scope text not null default 'india' check (region_scope in ('india', 'global_india_impact')),
  category text not null default 'Policy',
  india_impact_score integer not null default 70 check (india_impact_score between 0 and 100),
  india_impact_label text not null default 'Direct Coverage',
  ai_summary text,
  ai_key_takeaways jsonb not null default '[]'::jsonb,
  ai_india_impact_analysis text,
  ai_citations jsonb not null default '[]'::jsonb,
  ai_generated boolean not null default false,
  ai_model text,
  published_at timestamptz not null,
  collected_at timestamptz not null default now(),
  language text not null default 'en',
  metadata jsonb not null default '{}'::jsonb,
  search_tsv tsvector generated always as (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' ||
      coalesce(excerpt, '') || ' ' ||
      coalesce(ai_summary, '') || ' ' ||
      coalesce(ai_india_impact_analysis, '')
    )
  ) stored,
  created_at timestamptz not null default now()
);

-- 4. Semantic Embeddings (pgvector 1536 dims aligned with openai/text-embedding-3-small)
create table if not exists public.article_embeddings (
  id uuid primary key default gen_random_uuid(),
  article_id uuid unique not null references public.articles(id) on delete cascade,
  embedding extensions.vector(1536) not null,
  embedding_model text not null default 'openai/text-embedding-3-small',
  created_at timestamptz not null default now()
);

-- 5. Ingestion Telemetry Runs (n8n + Cloudflare + Server Pipeline Audit)
create table if not exists public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  pipeline_name text not null,
  provider text not null,
  fetched_count integer not null default 0,
  inserted_count integer not null default 0,
  clustered_count integer not null default 0,
  status text not null default 'success' check (status in ('running', 'success', 'partial', 'failed')),
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Indexes for fast India-first feeds, dual-timestamp sorting, clustering & vector search
create index if not exists idx_articles_scope_published on public.articles (region_scope, published_at desc);
create index if not exists idx_articles_category_published on public.articles (category, published_at desc);
create index if not exists idx_articles_collected_at on public.articles (collected_at desc);
create index if not exists idx_articles_cluster_id on public.articles (cluster_id);
create index if not exists idx_articles_source_id on public.articles (source_id);
create index if not exists idx_articles_search_tsv on public.articles using gin (search_tsv);
create index if not exists idx_articles_title_trgm on public.articles using gin (title extensions.gin_trgm_ops);
create index if not exists idx_article_embeddings_hnsw on public.article_embeddings using hnsw (embedding extensions.vector_cosine_ops);

-- Enable Row Level Security
alter table public.sources enable row level security;
alter table public.story_clusters enable row level security;
alter table public.articles enable row level security;
alter table public.article_embeddings enable row level security;
alter table public.ingestion_runs enable row level security;

-- Public read-only access for non-secret news metadata (writes require service_role)
drop policy if exists "Public read sources" on public.sources;
create policy "Public read sources" on public.sources
  for select to anon, authenticated using (true);

drop policy if exists "Public read story_clusters" on public.story_clusters;
create policy "Public read story_clusters" on public.story_clusters
  for select to anon, authenticated using (true);

drop policy if exists "Public read articles" on public.articles;
create policy "Public read articles" on public.articles
  for select to anon, authenticated using (true);

drop policy if exists "Public read ingestion_runs" on public.ingestion_runs;
create policy "Public read ingestion_runs" on public.ingestion_runs
  for select to anon, authenticated using (true);

drop policy if exists "Service role read article_embeddings" on public.article_embeddings;
create policy "Service role read article_embeddings" on public.article_embeddings
  for select to service_role using (true);

-- Semantic Vector Search RPC (pgvector cosine similarity)
create or replace function public.match_articles(
  query_embedding extensions.vector(1536),
  match_threshold float default 0.30,
  match_count int default 12,
  filter_scope text default null,
  filter_category text default null
)
returns table (
  id uuid,
  source_id uuid,
  cluster_id uuid,
  canonical_url text,
  title text,
  excerpt text,
  author text,
  publisher_name text,
  publisher_domain text,
  publisher_logo_url text,
  region_scope text,
  category text,
  india_impact_score integer,
  india_impact_label text,
  ai_summary text,
  ai_key_takeaways jsonb,
  ai_india_impact_analysis text,
  ai_citations jsonb,
  ai_generated boolean,
  ai_model text,
  published_at timestamptz,
  collected_at timestamptz,
  similarity float
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    a.id,
    a.source_id,
    a.cluster_id,
    a.canonical_url,
    a.title,
    a.excerpt,
    a.author,
    a.publisher_name,
    a.publisher_domain,
    a.publisher_logo_url,
    a.region_scope,
    a.category,
    a.india_impact_score,
    a.india_impact_label,
    a.ai_summary,
    a.ai_key_takeaways,
    a.ai_india_impact_analysis,
    a.ai_citations,
    a.ai_generated,
    a.ai_model,
    a.published_at,
    a.collected_at,
    (1 - (ae.embedding <=> query_embedding))::float as similarity
  from public.article_embeddings ae
  join public.articles a on a.id = ae.article_id
  where (1 - (ae.embedding <=> query_embedding)) > match_threshold
    and (filter_scope is null or a.region_scope = filter_scope)
    and (filter_category is null or a.category = filter_category)
  order by ae.embedding <=> query_embedding asc
  limit least(greatest(match_count, 1), 50);
$$;

-- Full-Text + Trigram Search RPC (Postgres fallback when embeddings are unavailable)
create or replace function public.search_articles_fts(
  search_query text,
  match_count int default 12,
  filter_scope text default null,
  filter_category text default null
)
returns table (
  id uuid,
  source_id uuid,
  cluster_id uuid,
  canonical_url text,
  title text,
  excerpt text,
  author text,
  publisher_name text,
  publisher_domain text,
  publisher_logo_url text,
  region_scope text,
  category text,
  india_impact_score integer,
  india_impact_label text,
  ai_summary text,
  ai_key_takeaways jsonb,
  ai_india_impact_analysis text,
  ai_citations jsonb,
  ai_generated boolean,
  ai_model text,
  published_at timestamptz,
  collected_at timestamptz,
  similarity float
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with q as (
    select
      nullif(trim(search_query), '') as raw_q,
      websearch_to_tsquery('english', coalesce(search_query, '')) as tsq
  )
  select
    a.id,
    a.source_id,
    a.cluster_id,
    a.canonical_url,
    a.title,
    a.excerpt,
    a.author,
    a.publisher_name,
    a.publisher_domain,
    a.publisher_logo_url,
    a.region_scope,
    a.category,
    a.india_impact_score,
    a.india_impact_label,
    a.ai_summary,
    a.ai_key_takeaways,
    a.ai_india_impact_analysis,
    a.ai_citations,
    a.ai_generated,
    a.ai_model,
    a.published_at,
    a.collected_at,
    greatest(
      coalesce(ts_rank_cd(a.search_tsv, q.tsq), 0),
      extensions.similarity(a.title, coalesce(q.raw_q, ''))
    )::float as similarity
  from public.articles a, q
  where q.raw_q is not null
    and (
      a.search_tsv @@ q.tsq
      or a.title ilike '%' || q.raw_q || '%'
      or a.excerpt ilike '%' || q.raw_q || '%'
      or coalesce(a.ai_india_impact_analysis, '') ilike '%' || q.raw_q || '%'
    )
    and (filter_scope is null or a.region_scope = filter_scope)
    and (filter_category is null or a.category = filter_category)
  order by similarity desc, a.published_at desc
  limit least(greatest(match_count, 1), 50);
$$;

grant execute on function public.match_articles(extensions.vector(1536), float, int, text, text) to anon, authenticated, service_role;
grant execute on function public.search_articles_fts(text, int, text, text) to anon, authenticated, service_role;
