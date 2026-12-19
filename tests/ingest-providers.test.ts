import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoryPastContext,
  buildSynthesizedTopicBrief,
  buildTopicDossier,
  classifyKarnatakaTopicCategory,
  cleanRagSnippetLines,
  clipExcerpt,
  deriveCrossSourceSummaryFallback,
  extractCleanHtmlSummary,
  extractEntityQueryCandidates,
  fetchBingNewsSearchArticles,
  fetchGoogleNewsSearchArticles,
  fetchKarnatakaLiveNews,
  fetchLiveMultiSourceSearchArticles,
  fetchSourceCandidates,
  fetchSourceEnrichment,
  fetchWikipediaBackground,
  filterAndRankSearchArticles,
  isKarnatakaRelevantArticle,
  parsePublishedIso,
  selectStrictlyRelatedPastArticles,
  stripHtmlAndDecode,
  type IngestSourceConfig,
} from '../src/lib/nexis/ingest-providers.ts';

const collectedAt = '2026-12-19T07:05:00.000Z';

test('clipExcerpt strips nothing extra and caps to 280 chars', () => {
  const longText = 'A'.repeat(320);
  const clipped = clipExcerpt(longText, 280);
  assert.equal(clipped.length, 280);
  assert.ok(clipped.endsWith('...'));});

test('parsePublishedIso handles ISO timestamps and SerpApi relative dates', () => {
  assert.equal(parsePublishedIso('2026-12-19T05:00:00Z', collectedAt), '2026-12-19T05:00:00.000Z');
  const relative = parsePublishedIso('2 hours ago', collectedAt);
  assert.notEqual(relative, collectedAt);
  assert.ok(!Number.isNaN(Date.parse(relative)));});

test('fetchSourceCandidates returns missing_key cleanly without leaking secrets', async () => {
  const src: IngestSourceConfig = {
    id: 'src-serp',
    slug: 'google-news-serpapi',
    name: 'Google News (SerpApi)',
    provider_type: 'api',
    provider_name: 'serpapi',
    feed_url: 'https://serpapi.com/search.json?engine=google_news',
    region_focus: 'india',
    category_default: 'Policy',
  };
  const result = await fetchSourceCandidates(src, collectedAt, {});
  assert.equal(result.status, 'missing_key');
  assert.equal(result.fetchedCount, 0);
  assert.match(result.errorMessage ?? '', /SERPAPI_API_KEY/);});

test('fetchSourceCandidates normalizes SerpApi google_news stories and NewsData payloads', async () => {
  const serpSrc: IngestSourceConfig = {
    id: 'src-serp',
    slug: 'google-news-serpapi',
    name: 'Google News (SerpApi)',
    provider_type: 'api',
    provider_name: 'serpapi',
    feed_url: 'https://serpapi.com/search.json?engine=google_news',
    region_focus: 'india',
    category_default: 'Policy',
  };

  const mockSerpFetch: typeof fetch = async (input) => {
    assert.ok(String(input).includes('engine=google_news'));
    return new Response(
      JSON.stringify({
        news_results: [
          {
            title: 'RBI digital payment push strengthens <b>UPI</b> settlement',
            link: 'https://www.thehindu.com/business/rbi-upi-test',
            snippet: '<p>New cross-border retail settlement rules announced.</p>',
            date: '1 hour ago',
            source: { name: 'The Hindu' },
          },
          {
            stories: [
              {
                title: 'India chip incentives draw semiconductor packaging partners',
                link: 'https://www.livemint.com/tech/india-chip-test',
                snippet: 'Fresh OSAT consortium proposals reviewed.',
                date: '2026-12-19T03:00:00Z',
                source: { name: 'Mint' },
              },
            ],
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const serpRes = await fetchSourceCandidates(
    serpSrc,
    collectedAt,
    { SERPAPI_API_KEY: 'dummy-test-key' },
    mockSerpFetch
  );
  assert.equal(serpRes.status, 'synced');
  assert.equal(serpRes.fetchedCount, 2);
  assert.equal(serpRes.candidates[0].region_scope, 'india');
  assert.equal(serpRes.candidates[0].excerpt, 'New cross-border retail settlement rules announced.');
  assert.equal(serpRes.candidates[1].category, 'Tech & AI');
  assert.equal(serpRes.candidates[1].collected_at, collectedAt);});

test('classifier uses word boundaries so "available" does not trigger Tech & AI', async () => {
  const src: IngestSourceConfig = {
    id: 'src-nd',
    slug: 'newsdata-india',
    name: 'NewsData.io India Feed',
    provider_type: 'api',
    provider_name: 'newsdata',
    feed_url: 'https://newsdata.io/api/1/latest?country=in',
    region_focus: 'india',
    category_default: 'Policy',
  };
  const res = await fetchSourceCandidates(
    src,
    collectedAt,
    { NEWSDATA_API_KEY: 'dummy' },
    async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              title: 'Andhra Pradesh DSC-2026 Hall Tickets Available for Download',
              link: 'https://www.deccanchronicle.com/southern-states/test',
              description: 'Recruitment examination details announced.',
              pubDate: '2026-12-18 13:36:57',
              source_name: 'Deccan Chronicle',
            },
          ],
        }),
        { status: 200 }
      )
  );
  assert.equal(res.candidates[0].category, 'Policy');});

test('fetchSourceCandidates sends POST Bearer request for Apify Google News actor and normalizes dataset array', async () => {
  const apifySrc: IngestSourceConfig = {
    id: 'src-apify',
    slug: 'apify-google-news',
    name: 'Apify Google News Scraper',
    provider_type: 'api',
    provider_name: 'apify',
    feed_url: 'https://api.apify.com/v2/acts/lhotanova~google-news-scraper/run-sync-get-dataset-items',
    region_focus: 'india',
    category_default: 'Policy',
  };

  const res = await fetchSourceCandidates(
    apifySrc,
    collectedAt,
    { APIFY_API_KEY: 'apify-dummy-token' },
    async (input, init) => {
      assert.ok(String(input).includes('lhotanova~google-news-scraper'));
      assert.equal(init?.method, 'POST');
      assert.equal((init?.headers as Record<string, string>)?.Authorization, 'Bearer apify-dummy-token');
      return new Response(
        JSON.stringify([
          {
            title: 'India semiconductor ecosystem attracts new packaging JV',
            link: 'https://www.livemint.com/companies/apify-chip-test',
            source: { title: 'Mint', url: 'https://www.livemint.com' },
            pubDate: '2026-12-19T04:00:00.000Z',
          },
        ]),
        { status: 201 }
      );
    }
  );

  assert.equal(res.status, 'synced');
  assert.equal(res.fetchedCount, 1);
  assert.equal(res.candidates[0].publisher_name, 'Mint');
  assert.equal(res.candidates[0].category, 'Tech & AI');
  assert.equal(res.candidates[0].region_scope, 'india');});

test('fetchGoogleNewsSearchArticles extracts real publisher source and classifies across all themes', async () => {
  const results = await fetchGoogleNewsSearchArticles('Bitcoin AND India', 6, async (input) => {
    assert.ok(String(input).includes('news.google.com/rss/search'));
    return new Response(
      `<rss><channel><item>
        <title>Bitcoin investors face paper losses amid quantum computing security concerns - Moneycontrol</title>
        <link>https://news.google.com/rss/articles/test123</link>
        <pubDate>Fri, 18 Dec 2026 18:57:10 GMT</pubDate>
        <source url="https://www.moneycontrol.com">Moneycontrol</source>
      </item></channel></rss>`,
      { status: 200 }
    );
  });

  assert.equal(results.length, 1);
  assert.equal(results[0].publisher_name, 'Moneycontrol');
  assert.equal(results[0].publisher_domain, 'moneycontrol.com');
  assert.equal(results[0].category, 'Markets');
  assert.equal(results[0].title, 'Bitcoin investors face paper losses amid quantum computing security concerns');
  assert.ok(results[0].ai_summary && results[0].ai_summary.length > 20);
  assert.ok((results[0].ai_india_impact_analysis ?? '').includes('Capital markets assessment'));});

test('fetchLiveMultiSourceSearchArticles merges real excerpts from GNews/NewsData and Google News <ol><li> bullets', async () => {
  const res = await fetchLiveMultiSourceSearchArticles(
    'RBI monetary policy',
    { GNEWS_API_KEY: 'test-gnews' },
    8,
    async (input) => {
      const url = String(input);
      if (url.includes('gnews.io')) {
        return new Response(
          JSON.stringify({
            articles: [
              {
                title: 'RBI MPC hikes repo rate by 50 bps amid inflation pressure',
                url: 'https://economictimes.indiatimes.com/markets/rbi-mpc-test',
                description: 'The Monetary Policy Committee voted 5-1 to lift the benchmark repo rate by 50 bps.',
                publishedAt: '2026-12-19T05:00:00Z',
                source: { name: 'The Economic Times' },
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('bing.com')) {
        return new Response('<rss><channel></channel></rss>', { status: 200 });
      }
      return new Response(
        `<rss><channel><item>
          <title>Future rate action remains data dependent - Mint</title>
          <link>https://news.google.com/rss/articles/mpc1</link>
          <pubDate>Sat, 19 Dec 2026 06:00:00 GMT</pubDate>
          <description>&lt;ol&gt;&lt;li&gt;MPC signals calibrated liquidity tightening - The Hindu&lt;/li&gt;&lt;/ol&gt;</description>
          <source url="https://www.livemint.com">Mint</source>
        </item></channel></rss>`,
        { status: 200 }
      );
    }
  );

  assert.equal(res.articles.length, 2);
  assert.match(res.articles[0].ai_summary ?? '', /50 bps/);
  assert.match(res.articles[0].ai_india_impact_analysis ?? '', /Monetary & liquidity assessment/);
  assert.ok(res.articles[1].ai_key_takeaways.some((t) => t.includes('calibrated liquidity tightening')));});

test('filterAndRankSearchArticles removes off-topic noise and buildTopicDossier unites current and previous coverage', () => {
  const weatherFiltered = filterAndRankSearchArticles('weather', [
    { title: 'Keep Sensitive Data Away From Frontier LLMs', excerpt: 'Enterprise AI security advice.', published_at: '2026-12-18T12:00:00Z' },
    { title: 'IMD cold day warnings for North India', excerpt: 'Two western disturbances trigger fog alerts.', published_at: '2026-12-19T05:00:00Z' },
  ]);
  assert.equal(weatherFiltered.length, 1);
  assert.match(weatherFiltered[0].title, /IMD/);

  const brief = buildSynthesizedTopicBrief({
    title: 'Weather stress turns 2026 into a difficult year for crops',
    excerpt: 'Rainfall shortages and El Nino shifts disrupted farm output.',
    publisher_name: 'The Hindu',
    region_scope: 'india',
    category: 'Economy',
  });
  assert.match(brief.ai_india_impact_analysis, /Weather & climate brief/);

  const dossier = buildTopicDossier(
    'weather',
    [
      {
        id: 'db-1',
        source_id: null,
        cluster_id: null,
        canonical_url: 'https://example.com/prev-weather',
        title: 'Two western disturbances expected to bring wet spells',
        excerpt: 'Two western disturbances are driven by upper-air troughs over northern states.',
        author: null,
        publisher_name: 'The Tribune',
        publisher_domain: 'tribuneindia.com',
        publisher_logo_url: null,
        region_scope: 'india',
        category: 'Policy',
        india_impact_score: 82,
        india_impact_label: 'Direct Coverage',
        ai_summary: 'The Tribune noted incoming western disturbances.',
        ai_key_takeaways: ['Wet spell predicted for 4 days.'],
        ai_india_impact_analysis: 'May affect winter travel and crop moisture.',
        ai_citations: [{ publisher: 'The Tribune', url: 'https://example.com/prev-weather' }],
        ai_generated: false,
        ai_model: null,
        published_at: '2026-12-18T14:20:00Z',
        collected_at: '2026-12-18T15:00:00Z',
      },
    ],
    [
      {
        id: 'live-1',
        source_id: null,
        cluster_id: null,
        canonical_url: 'https://example.com/curr-weather',
        title: 'IMD issues December 19 cold day and dense fog alerts across North India',
        excerpt: 'IMD issued cold day warnings across Himachal Pradesh and dense fog alerts across UP and Punjab due to persistent chill.',
        author: null,
        publisher_name: 'The Economic Times',
        publisher_domain: 'economictimes.indiatimes.com',
        publisher_logo_url: null,
        region_scope: 'india',
        category: 'Policy',
        india_impact_score: 83,
        india_impact_label: 'Direct Coverage',
        ai_summary: 'The Economic Times reports IMD cold day warnings across North India.',
        ai_key_takeaways: ['Cold day warnings for Dec 19.'],
        ai_india_impact_analysis: 'Weather & climate brief (The Economic Times): Cold alerts.',
        ai_citations: [{ publisher: 'The Economic Times', url: 'https://example.com/curr-weather' }],
        ai_generated: false,
        ai_model: 'Nexis Metadata Synthesizer',
        published_at: '2026-12-19T06:30:00Z',
        collected_at: '2026-12-19T08:00:00Z',
      },
    ]
  );

  assert.equal(dossier.currentCount, 1);
  assert.equal(dossier.previousCount, 1);
  assert.equal(dossier.timeline.length, 2);
  assert.equal(dossier.timeline[0].isHistorical, true);
  assert.equal(dossier.timeline[1].isHistorical, false);
  assert.match(dossier.previousContextSummary, /1 live multi-source.*1 previously stored/);
  assert.match(dossier.currentSummary, /The Economic Times/);
  assert.match(dossier.backgroundAndWhy, /Earlier · |due to|western disturbances/);});

test('selectStrictlyRelatedPastArticles blocks random past news and keeps only strict matching prior story evolution', () => {
  const current = {
    canonical_url: 'https://example.com/curr-mp-cold',
    title: 'Madhya Pradesh Weather Update: Cold Wave Intensifies, Fog Delays Trains',
    excerpt: 'Cold wave gripped Bhopal and dense fog disrupted rail schedules across Madhya Pradesh.',
    publisher_name: 'Free Press Journal',
    published_at: '2026-12-19T06:00:00Z',
    cluster_id: null,
  };

  const candidates = [
    {
      canonical_url: 'https://example.com/random-crypto',
      title: 'Bitcoin investors face $400 billion losses amid ETF outflows',
      excerpt: 'Global crypto market selloff continues after institutional sales.',
      publisher_name: 'Moneycontrol',
      published_at: '2026-12-18T18:00:00Z',
      cluster_id: null,
    },
    {
      canonical_url: 'https://example.com/random-navy',
      title: 'Indian Navy and Mauritius seize drugs worth Rs 1,050 crore',
      excerpt: 'Joint anti-narcotics patrol in Indian Ocean.',
      publisher_name: 'NDTV',
      published_at: '2026-12-18T17:00:00Z',
      cluster_id: null,
    },
    {
      canonical_url: 'https://example.com/earlier-cold-wave',
      title: 'Cold wave conditions and dense fog alert issued for Madhya Pradesh districts',
      excerpt: 'IMD warned temperatures in Madhya Pradesh could dip sharply overnight with morning fog.',
      publisher_name: 'The Times of India',
      published_at: '2026-12-17T14:00:00Z',
      cluster_id: null,
    },
  ];

  const matched = selectStrictlyRelatedPastArticles(current, candidates, 5);
  assert.equal(matched.length, 1);
  assert.equal(matched[0].canonical_url, 'https://example.com/earlier-cold-wave');

  const ctx = buildStoryPastContext(current, matched);
  assert.equal(ctx.matchedCount, 1);
  assert.equal(ctx.timeline.length, 2);
  assert.equal(ctx.timeline[0].isCurrent, false);
  assert.equal(ctx.timeline[1].isCurrent, true);
  assert.match(ctx.backgroundSummary, /The Times of India/);

  const chipCurrent = {
    canonical_url: 'https://www.livemint.com/semicon-2',
    title: 'India’s chip design play gets a ₹24,000-cr war chest',
    excerpt: 'Government plans incentives for 200 chip-design startups under Semicon 2.0.',
    publisher_name: 'Mint',
    published_at: '2026-12-19T01:30:22Z',
    cluster_id: 'cluster-semicon',
  };
  const chipMatched = selectStrictlyRelatedPastArticles(chipCurrent, [
    {
      canonical_url: 'https://example.com/anthropic',
      title: 'Anthropic soars 12% to close above $2 trillion market cap',
      excerpt: 'AI safety firm gains institutional valuation.',
      publisher_name: 'CNBC',
      published_at: '2026-12-18T22:00:00Z',
      cluster_id: 'cluster-semicon',
    },
    {
      canonical_url: 'https://example.com/eu-2022',
      title: 'The EU’s Confused Role in the Chip War',
      excerpt: 'European industrial discussion from 2022.',
      publisher_name: 'IPQ',
      published_at: '2022-09-29T07:00:00Z',
      cluster_id: null,
    },
    {
      canonical_url: 'https://example.com/ey-india-semicon',
      title: 'India’s semiconductor ecosystem: From fabs to ecosystem leadership',
      excerpt: 'India transitions chip design incentives toward broader fabrication partnerships.',
      publisher_name: 'EY',
      published_at: '2026-09-20T16:36:41Z',
      cluster_id: null,
    },
  ]);
  assert.equal(chipMatched.length, 1);
  assert.equal(chipMatched[0].canonical_url, 'https://example.com/ey-india-semicon');});

test('extractCleanHtmlSummary extracts meta, JSON-LD, and clean prose while filtering cookie noise', () => {
  const html = `
    <html>
      <head>
        <meta name="description" content="Gangawati air quality measured Moderate today with PM2.5 levels around 18 micrograms per cubic metre across monitoring stations." />
        <script type="application/ld+json">{"@type":"NewsArticle","description":"Detailed city monitoring bulletin for Koppal district."}</script>
      </head>
      <body>
        <p>We use cookies and privacy preferences. Accept all cookies to continue reading and subscribe now.</p>
        <p>Local air sensors reported steady winds across northern Karnataka agricultural belts throughout the morning session.</p>
        <p>Download mobile app or sign in to continue.</p>
      </body>
    </html>
  `;
  const extracted = extractCleanHtmlSummary(html);
  assert.ok(extracted.summary);
  assert.match(extracted.summary, /Gangawati air quality measured Moderate/i);
  assert.match(extracted.summary, /northern Karnataka agricultural belts/i);
  assert.ok(!/cookies/i.test(extracted.summary));
  assert.ok(extracted.highlights.length >= 2);});

test('cleanRagSnippetLines drops navigation/UI lines and keeps factual lines', () => {
  const raw = [
    'Sign in | Subscribe | Cart | WhatsApp | Home',
    'MENU • INDIA • WORLD • BUSINESS',
    'Gangawati real-time PM2.5 concentration stayed near 18.4 µg/m³ during morning hours across Koppal.',
    'Municipal clean-air advisories recommend monitoring dusk traffic dust near state highway corridors.',
  ].join('\n');

  const lines = cleanRagSnippetLines(raw);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /PM2\.5 concentration/);
  assert.match(lines[1], /Municipal clean-air advisories/);});

test('fetchWikipediaBackground resolves entity background from MediaWiki API', async () => {
  const mockFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('action=query')) {
      return new Response(
        JSON.stringify({ query: { search: [{ title: 'Gangavati, Karnataka' }] } }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        type: 'standard',
        title: 'Gangavati, Karnataka',
        description: 'City in Karnataka, India',
        extract: 'Gangavati is a commercial hub in Koppal district of Karnataka known for paddy cultivation.',
        content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Gangavati,_Karnataka' } },
      }),
      { status: 200 }
    );
  }) as typeof fetch;

  const entity = await fetchWikipediaBackground(
    'Gangawati Air Quality Index (AQI) and India Air Pollution',
    mockFetch
  );
  assert.ok(entity);
  assert.equal(entity.title, 'Gangavati, Karnataka');
  assert.equal(entity.description, 'City in Karnataka, India');
  assert.match(entity.extract, /Koppal district/);});

test('fetchSourceEnrichment enriches Google News stub via Apify RAG and merges GNews content', async () => {
  const mockFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('apify~rag-web-browser')) {
      return new Response(
        JSON.stringify([
          {
            metadata: {
              title: 'Unrelated Ballari Violence Political Relapse',
              url: 'https://www.iqair.com/other-unrelated',
              description: 'Unrelated earlier opinion column.',
            },
            text: 'Unrelated column text.',
          },
          {
            metadata: {
              title: 'Gangawati Air Quality Index (AQI) and India Air Pollution',
              url: 'https://www.iqair.com/qa/air-quality/india/karnataka/gangawati',
              description: 'Gangawati Air Quality Index (AQI) is now Moderate with real-time PM2.5 and weather readings.',
            },
            text: 'Sign in\nStory continues below. Go Ad Lite\nReal-time AQI readings indicate steady particulate levels near monitoring station sensors across Gangawati.',
          },
        ]),
        { status: 200 }
      );
    }
    if (url.includes('action=query')) {
      return new Response(
        JSON.stringify({ query: { search: [{ title: 'Gangavati, Karnataka' }] } }),
        { status: 200 }
      );
    }
    if (url.includes('rest_v1/page/summary')) {
      return new Response(
        JSON.stringify({
          type: 'standard',
          title: 'Gangavati, Karnataka',
          description: 'City in Karnataka, India',
          extract: 'Gangavati is a town and municipal council in Koppal district, Karnataka.',
          content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Gangavati,_Karnataka' } },
        }),
        { status: 200 }
      );
    }
    if (url.includes('gnews.io')) {
      return new Response(
        JSON.stringify({
          articles: [
            {
              title: 'Karnataka monsoon update',
              url: 'https://example.com/karnataka-monsoon',
              description: 'IMD issues rainfall yellow alert across interior districts.',
              content: 'Synopsis Heavy rainfall expected in Koppal and Raichur belts over 48 hours... [1420 chars]',
              publishedAt: '2026-12-19T06:00:00Z',
              source: { name: 'Deccan Herald' },
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  const enriched = await fetchSourceEnrichment(
    {
      canonical_url: 'https://news.google.com/rss/articles/CBMiW0FVX3lxTE0',
      publisher_domain: 'iqair.com',
      publisher_name: 'IQAir',
      title: 'Gangawati Air Quality Index (AQI) and India Air Pollution',
      excerpt: 'Gangawati Air Quality Index (AQI) and India Air Pollution',
    },
    { APIFY_API_KEY: 'test-apify-key' },
    mockFetch
  );

  assert.equal(
    enriched.resolvedSourceUrl,
    'https://www.iqair.com/qa/air-quality/india/karnataka/gangawati'
  );
  assert.ok(enriched.sourceSummary);
  assert.match(enriched.sourceSummary, /Moderate with real-time PM2\.5/);
  assert.ok(enriched.sourceHighlights.length >= 1);
  assert.equal(enriched.entityContext?.title, 'Gangavati, Karnataka');

  const liveSearch = await fetchLiveMultiSourceSearchArticles(
    'Karnataka monsoon',
    { GNEWS_API_KEY: 'test-gnews-key' },
    5,
    mockFetch
  );
  assert.equal(liveSearch.articles.length, 1);
  assert.match(liveSearch.articles[0].excerpt, /yellow alert/);
  assert.match(liveSearch.articles[0].excerpt, /Heavy rainfall expected/);
  assert.ok(!/\[1420 chars\]|Synopsis/.test(liveSearch.articles[0].excerpt));});

test('extractCleanHtmlSummary strips nav/script JS ternaries and extractEntityQueryCandidates avoids false pop-culture entities', () => {
  const dirtyHtml = `
    <html>
      <head><meta name="description" content="Ballari suffers September sizzle" /></head>
      <body>
        <nav><p>Israel-US strikes on Iran Delimitation Ground Zero Spotlight menu items here.</p></nav>
        <script><p>const cls = change > 0 ? 'text-green' : 'text-red';</p></script>
        <p>0 ? 'text-green' : 'text-red' portfolio gain value calculation helper text.</p>
        <p>As per Weather Department data, Ballari is reeling under intense daytime and nighttime heat conditions with temperatures reaching 36.8 degrees.</p>
      </body>
    </html>
  `;
  const clean = extractCleanHtmlSummary(dirtyHtml, 'Ballari suffers September sizzle');
  assert.ok(clean.summary);
  assert.match(clean.summary, /Weather Department data, Ballari/i);
  assert.ok(!/text-green|Israel-US/.test(clean.summary));

  const entityTerms = extractEntityQueryCandidates(
    'Juvenile among three killed in road accident near Kampli in Ballari district'
  );
  assert.ok(entityTerms.includes('Kampli'));
  assert.ok(entityTerms.includes('Ballari'));
  assert.ok(!entityTerms.includes('Juvenile'));

  const ragCleaned = cleanRagSnippetLines(
    [
      'Story continues below. Go Ad Lite',
      'Last Updated : 19 September 2026, 23:17 IST',
      'HomePersonal FinanceBankingBallari suffers September sizzle',
      'Ballari suffers September sizzle',
      'Last year around September 10 to 16, Ballari recorded maximum temperatures from 27.1 degree to 31.9 degree, jumping to 36.8 degree this year.',
    ].join('\n'),
    'Ballari suffers September sizzle'
  );
  assert.equal(ragCleaned.length, 1);
  assert.match(ragCleaned[0], /36\.8 degree/);});

test('fetchWikipediaBackground rejects entertainment disambiguations for civic news and deriveCrossSourceSummaryFallback recovers sibling text', async () => {
  const mockWikiFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('action=query')) {
      return new Response(
        JSON.stringify({ query: { search: [{ title: 'Pepe Jeans' }] } }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({
        type: 'standard',
        title: 'Pepe Jeans',
        description: 'Denim and casual wear fashion brand',
        extract: 'Pepe Jeans is a European denim and clothing brand founded in London.',
      }),
      { status: 200 }
    );
  }) as typeof fetch;

  const rejected = await fetchWikipediaBackground(
    'Only three of 63 jeans units in Ballari operational after KSPCB crackdown',
    mockWikiFetch
  );
  assert.equal(rejected, null);

  const fallback = deriveCrossSourceSummaryFallback(
    {
      title: 'Ballari suffers September sizzle',
      excerpt: 'Ballari suffers September sizzle',
      publisher_name: 'Deccan Herald',
    },
    [
      {
        canonical_url: 'https://www.thehindu.com/news/national/karnataka/ballari-heat-wave',
        title: 'Ballari suffers intense September heat as maximum touches 36.8°C',
        excerpt: 'Weather monitors in Ballari reported day and night heatwaves exceeding prior September norms by over 4 degrees.',
        publisher_name: 'The Hindu',
        published_at: '2026-12-19T06:00:00Z',
      },
    ]
  );
  assert.equal(fallback.resolvedSourceUrl, 'https://www.thehindu.com/news/national/karnataka/ballari-heat-wave');
  assert.ok(fallback.sourceSummary);
  assert.match(fallback.sourceSummary, /exceeding prior September norms/);

  const titleCaseTerms = extractEntityQueryCandidates(
    'Three Youths Killed After Tractor Rams Into Motorcycle Near Kampli in Ballari'
  );
  assert.ok(titleCaseTerms.includes('Kampli'));
  assert.ok(titleCaseTerms.includes('Ballari'));
  assert.ok(!titleCaseTerms.some((t) => /Motorcycle|Tractor|Youths/i.test(t)));

  assert.equal(stripHtmlAndDecode('Russia&#x27;s transport &amp; rail&mdash;update'), "Russia's transport & rail—update");
});

test('fetchBingNewsSearchArticles unwraps canonical URL and fetchSourceEnrichment uses Bing fallback cleanly', async () => {
  const mockBingFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('bing.com/news/search')) {
      return new Response(
        `<?xml version="1.0" encoding="utf-8" ?>
        <rss version="2.0" xmlns:News="https://www.bing.com/news/search">
          <channel>
            <item>
              <title>Ballari suffers September sizzle</title>
              <link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;url=https%3a%2f%2fwww.deccanherald.com%2findia%2fkarnataka%2fballari-suffers-september-sizzle-4152384&amp;mkt=en-in</link>
              <description>Ballari: Temperature in Ballari is on the rise compared with last year. Weather Department data shows daytime highs touching 36.8 degrees.</description>
              <pubDate>Sat, 19 Sep 2026 10:47:00 GMT</pubDate>
              <News:Source>Deccan Herald</News:Source>
            </item>
          </channel>
        </rss>`,
        { status: 200 }
      );
    }
    if (url.includes('deccanherald.com')) {
      return new Response('Forbidden', { status: 403 });
    }
    if (url.includes('en.wikipedia.org/w/api.php')) {
      return new Response(
        JSON.stringify({ query: { search: [{ title: 'Ballari' }] } }),
        { status: 200 }
      );
    }
    if (url.includes('rest_v1/page/summary')) {
      return new Response(
        JSON.stringify({
          type: 'standard',
          title: 'Ballari',
          description: 'City in Karnataka, India',
          extract: 'Ballari is a city in the Ballari district in state of Karnataka, India.',
        }),
        { status: 200 }
      );
    }
    return new Response('', { status: 404 });
  }) as typeof fetch;

  const bingItems = await fetchBingNewsSearchArticles('Ballari suffers September sizzle', 5, mockBingFetch);
  assert.equal(bingItems.length, 1);
  assert.equal(
    bingItems[0].canonical_url,
    'https://www.deccanherald.com/india/karnataka/ballari-suffers-september-sizzle-4152384'
  );
  assert.equal(bingItems[0].publisher_name, 'Deccan Herald');
  assert.match(bingItems[0].excerpt, /36\.8 degrees/);

  const enriched = await fetchSourceEnrichment(
    {
      canonical_url: 'https://news.google.com/rss/articles/CBMistub',
      publisher_domain: 'deccanherald.com',
      publisher_name: 'Deccan Herald',
      title: 'Ballari suffers September sizzle',
      excerpt: 'Ballari suffers September sizzle',
    },
    {},
    mockBingFetch
  );
  assert.equal(
    enriched.resolvedSourceUrl,
    'https://www.deccanherald.com/india/karnataka/ballari-suffers-september-sizzle-4152384'
  );
  assert.ok(enriched.sourceSummary);
  assert.match(enriched.sourceSummary, /Temperature in Ballari is on the rise/);
  assert.equal(enriched.entityContext?.title, 'Ballari');

  // Guard against substituting a wrong city / wrong publisher (e.g. Durgapur TOI on Gangawati IQAir)
  const crossCityFallback = deriveCrossSourceSummaryFallback(
    {
      title: 'Gangawati Air Quality Index (AQI) and India Air Pollution',
      excerpt: 'Gangawati Air Quality Index (AQI) and India Air Pollution',
      publisher_name: 'IQAir',
    },
    [
      {
        canonical_url: 'https://timesofindia.indiatimes.com/weather/durgapur-aqi-level-air-quality-index-today/3392',
        title: 'Durgapur Air Quality Index (AQI) | India Air Pollution',
        excerpt: 'Check the latest real-time Air Quality Index (AQI) updates for Durgapur and other Indian cities.',
        publisher_name: 'Times of India',
        published_at: '2026-12-19T06:00:00Z',
      },
    ]
  );
  assert.equal(crossCityFallback.sourceSummary, null);
});

test('fetchKarnatakaLiveNews filters strictly to Karnataka beats, excludes stale archive items, and prioritizes today news', async () => {
  assert.equal(isKarnatakaRelevantArticle('Siddaramaiah seeks delimitation review in Karnataka', '', 'politics'), true);
  assert.equal(isKarnatakaRelevantArticle('IPL 2027 Auction: RCB squad review in Bengaluru', '', 'cricket'), true);
  assert.equal(isKarnatakaRelevantArticle('Mumbai local train schedule update', '', 'all'), false);
  assert.equal(classifyKarnatakaTopicCategory('KSCA honours 10 Karnataka cricket greats', ''), 'Cricket & Sports');
  assert.equal(classifyKarnatakaTopicCategory('Congress and BJP spar in Vidhana Soudha', ''), 'Politics');

  const nowIso = '2026-12-19T14:30:00.000Z';
  const mockKaFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('bing.com/news/search')) {
      return new Response(
        `<rss version="2.0" xmlns:News="https://www.bing.com/news/search">
          <channel>
            <item>
              <title>Yathindra says he advised Siddaramaiah on 2028 Karnataka polls</title>
              <link>http://www.bing.com/news/apiclick.aspx?url=https%3a%2f%2fwww.thehindu.com%2fnews%2fkarnataka-polls-2028</link>
              <description>Minister Yathindra Siddaramaiah spoke in Mysuru about the upcoming Karnataka assembly contest.</description>
              <pubDate>Sat, 19 Dec 2026 09:00:00 GMT</pubDate>
              <News:Source>The Hindu</News:Source>
            </item>
            <item>
              <title>Old 2023 Karnataka poll gossip</title>
              <link>http://www.bing.com/news/apiclick.aspx?url=https%3a%2f%2fexample.com%2fold-2023</link>
              <description>Outdated election report from years ago.</description>
              <pubDate>Wed, 17 May 2023 10:00:00 GMT</pubDate>
              <News:Source>OldWire</News:Source>
            </item>
          </channel>
        </rss>`,
        { status: 200 }
      );
    }
    if (url.includes('news.google.com/rss/search')) {
      return new Response(
        `<rss><channel>
          <item>
            <title>IPL 2027: RCB buys Karnataka all-rounder Manvanth Kumar - Indian Express</title>
            <link>https://news.google.com/rss/articles/rcb1</link>
            <pubDate>Sat, 19 Dec 2026 11:15:00 GMT</pubDate>
            <source url="https://indianexpress.com">The Indian Express</source>
          </item>
          <item>
            <title>Paris fashion show kicks off - Vogue</title>
            <link>https://news.google.com/rss/articles/paris1</link>
            <pubDate>Sat, 19 Dec 2026 12:00:00 GMT</pubDate>
            <source url="https://vogue.com">Vogue</source>
          </item>
        </channel></rss>`,
        { status: 200 }
      );
    }
    return new Response('', { status: 404 });
  }) as typeof fetch;

  const kaAll = await fetchKarnatakaLiveNews({
    topic: 'all',
    limit: 12,
    env: {},
    fetchImpl: mockKaFetch,
    nowIso,
  });

  assert.equal(kaAll.articles.length, 2);
  assert.equal(kaAll.todayCount, 2);
  assert.ok(!kaAll.articles.some((a) => /2023|Paris/i.test(a.title)));
  assert.ok(kaAll.articles.some((a) => a.category === 'Politics'));
  assert.ok(kaAll.articles.some((a) => a.category === 'Cricket & Sports'));

  const kaCricket = await fetchKarnatakaLiveNews({
    topic: 'cricket',
    limit: 12,
    env: {},
    fetchImpl: mockKaFetch,
    nowIso,
  });
  assert.equal(kaCricket.articles.length, 1);
  assert.equal(kaCricket.articles[0].category, 'Cricket & Sports');
});
