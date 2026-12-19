-- Replace separate SerpApi Google News placeholder with unified live Google News India integration
delete from public.sources where slug = 'google-news-serpapi';

insert into public.sources (
  slug, name, provider_type, provider_name, feed_url, homepage_url,
  region_focus, category_default, reliability_tier, is_active, last_fetched_at
)
values (
  'google-news-india',
  'Google News India (Unified)',
  'rss',
  'rss',
  'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en',
  'https://news.google.com',
  'india',
  'Policy',
  'verified',
  true,
  now()
)
on conflict (slug) do update set
  name = excluded.name,
  provider_type = excluded.provider_type,
  provider_name = excluded.provider_name,
  feed_url = excluded.feed_url,
  homepage_url = excluded.homepage_url,
  region_focus = excluded.region_focus,
  last_fetched_at = now();
