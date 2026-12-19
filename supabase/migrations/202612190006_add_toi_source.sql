-- Add The Times of India Top Stories RSS source for 24/7 Cloudflare Worker Cron ingestion
insert into public.sources (
  slug, name, provider_type, provider_name, feed_url, homepage_url,
  region_focus, category_default, reliability_tier, is_active, last_fetched_at
)
values (
  'times-of-india',
  'The Times of India',
  'rss',
  'rss',
  'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',
  'https://timesofindia.indiatimes.com',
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
  is_active = true;
