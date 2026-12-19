-- Add Apify Google News Scraper API source to public.sources
alter table public.sources
  drop constraint if exists sources_provider_name_check;

alter table public.sources
  add constraint sources_provider_name_check
  check (provider_name in ('newsdata', 'gnews', 'newsapi', 'serpapi', 'apify', 'rss'));

insert into public.sources (
  slug, name, provider_type, provider_name, feed_url, homepage_url,
  region_focus, category_default, reliability_tier, is_active, last_fetched_at
)
values (
  'apify-google-news',
  'Apify Google News Scraper',
  'api',
  'apify',
  'https://api.apify.com/v2/acts/lhotanova~google-news-scraper/run-sync-get-dataset-items',
  'https://apify.com/lhotanova/google-news-scraper',
  'india',
  'Policy',
  'verified',
  true,
  null
)
on conflict (slug) do update set
  name = excluded.name,
  provider_name = excluded.provider_name,
  feed_url = excluded.feed_url,
  homepage_url = excluded.homepage_url,
  region_focus = excluded.region_focus,
  category_default = excluded.category_default;
