-- Replace Brave News Search with Google News via SerpApi in public.sources
update public.articles
set source_id = null
where source_id in (
  select id from public.sources where slug = 'brave-news-india' or provider_name = 'brave'
);

delete from public.sources
where slug = 'brave-news-india' or provider_name = 'brave';

alter table public.sources
  drop constraint if exists sources_provider_name_check;

alter table public.sources
  add constraint sources_provider_name_check
  check (provider_name in ('newsdata', 'gnews', 'newsapi', 'serpapi', 'rss'));

insert into public.sources (
  slug, name, provider_type, provider_name, feed_url, homepage_url,
  region_focus, category_default, reliability_tier, is_active, last_fetched_at
)
values (
  'google-news-serpapi',
  'Google News (SerpApi)',
  'api',
  'serpapi',
  'https://serpapi.com/search.json?engine=google_news&gl=in&hl=en&q=India+policy+economy+semiconductor',
  'https://news.google.com',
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
