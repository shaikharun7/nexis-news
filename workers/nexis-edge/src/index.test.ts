import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { handleRequest, type NexisEnv } from './index.ts';
import {
  EDGE_INGEST_FEEDS,
  fetchApiProviderArticles,
  fetchEdgeArticleContext,
  fetchKarnatakaEdgeFeed,
  parseFeedItemsWithFastXml,
  runScheduledIngestion,
} from './ingest.ts';

const baseEnv: NexisEnv = {
  ENVIRONMENT: 'test',
  CACHE_TTL_SECONDS: '120',
  AI_GATEWAY_URL: 'https://ai-gateway.vercel.sh/v1',
  EMBEDDING_MODEL: 'openai/text-embedding-3-small',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service-role',
  CACHE_PURGE_SECRET: 'purge-secret-123',
  ALLOWED_ORIGINS: 'http://localhost:3000',
};

test('GET /health returns ok payload with no-store', async () => {
  const res = await handleRequest(new Request('https://edge.nexis.local/health'), baseEnv);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  const body = (await res.json()) as { status: string; service: string };
  assert.equal(body.status, 'ok');
  assert.equal(body.service, 'nexis-edge');
});

test('POST /v1/cache/purge rejects unauthenticated calls', async () => {
  const res = await handleRequest(
    new Request('https://edge.nexis.local/v1/cache/purge', { method: 'POST' }),
    baseEnv
  );
  assert.equal(res.status, 401);
});

test('POST /v1/cache/purge succeeds with valid Bearer token', async () => {
  const res = await handleRequest(
    new Request('https://edge.nexis.local/v1/cache/purge', {
      method: 'POST',
      headers: { Authorization: 'Bearer purge-secret-123' },
    }),
    baseEnv
  );
  assert.equal(res.status, 200);
  const body = (await res.json()) as { purged: string[] };
  assert.equal(body.purged.length, 5);
});

test('POST /v1/search rejects empty query with 400', async () => {
  const res = await handleRequest(
    new Request('https://edge.nexis.local/v1/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '   ' }),
    }),
    baseEnv
  );
  assert.equal(res.status, 400);
});

test('POST /v1/ingest rejects unauthenticated calls with 401', async () => {
  const res = await handleRequest(
    new Request('https://edge.nexis.local/v1/ingest', { method: 'POST' }),
    baseEnv
  );
  assert.equal(res.status, 401);
});

test('parseFeedItemsWithFastXml strips HTML, enforces <=300 char excerpts, and records dual timestamps', () => {
  const collectedAt = '2026-12-19T16:00:00.000Z';
  const longSnippet = `<p><b>Bengaluru:</b> ${'A'.repeat(340)} &amp; <i>more text</i></p>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0">
      <channel>
        <item>
          <title>India approves semiconductor R&amp;D push - The Hindu</title>
          <link>https://www.thehindu.com/news/national/semicon-rd</link>
          <description>${longSnippet}</description>
          <pubDate>Sat, 19 Dec 2026 12:30:00 GMT</pubDate>
          <category>Technology</category>
          <source url="https://www.thehindu.com">The Hindu</source>
        </item>
      </channel>
    </rss>`;

  const parsed = parseFeedItemsWithFastXml(xml, EDGE_INGEST_FEEDS[0], collectedAt, 'src-uuid-1');
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'India approves semiconductor R&D push');
  assert.equal(parsed[0].publisher_name, 'The Hindu');
  assert.equal(parsed[0].publisher_domain, 'thehindu.com');
  assert.equal(parsed[0].category, 'Tech & AI');
  assert.equal(parsed[0].published_at, '2026-12-19T12:30:00.000Z');
  assert.equal(parsed[0].collected_at, collectedAt);
  assert.ok(parsed[0].excerpt.length <= 300);
  assert.ok(!parsed[0].excerpt.includes('<b>'));
});

test('runScheduledIngestion upserts deduplicated RSS items into Supabase on canonical_url conflict and logs embeddings', async () => {
  let upsertPayload: Array<Record<string, unknown>> = [];
  let embeddingUpserted = false;
  let telemetryPosted = false;

  const mockFetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/rest/v1/sources')) {
      return new Response(JSON.stringify([{ id: 'src-hindu', slug: 'the-hindu-national' }]), { status: 200 });
    }
    if (url.includes('/rest/v1/articles?on_conflict=canonical_url')) {
      upsertPayload = JSON.parse(String(init?.body ?? '[]')) as Array<Record<string, unknown>>;
      return new Response(
        JSON.stringify(upsertPayload.map((a, idx) => ({ id: `art-${idx}`, title: a.title, excerpt: a.excerpt }))),
        { status: 201 }
      );
    }
    if (url.includes('/embeddings')) {
      return new Response(
        JSON.stringify({
          data: upsertPayload.map(() => ({ embedding: Array.from({ length: 1536 }, () => 0.01) })),
        }),
        { status: 200 }
      );
    }
    if (url.includes('/rest/v1/article_embeddings')) {
      embeddingUpserted = true;
      return new Response('[]', { status: 201 });
    }
    if (url.includes('/rest/v1/ingestion_runs')) {
      telemetryPosted = true;
      return new Response('[]', { status: 201 });
    }
    // Feed XML mock
    return new Response(
      `<rss version="2.0"><channel><item>
        <title>RBI holds policy focus in India - Times of India</title>
        <link>https://timesofindia.indiatimes.com/business/rbi-test-1</link>
        <description>RBI retains inflation vigil across domestic credit markets in India.</description>
        <pubDate>Sat, 19 Dec 2026 14:00:00 GMT</pubDate>
      </item></channel></rss>`,
      { status: 200 }
    );
  }) as typeof fetch;

  const summary = await runScheduledIngestion(
    {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role',
      AI_GATEWAY_URL: baseEnv.AI_GATEWAY_URL,
      EMBEDDING_MODEL: baseEnv.EMBEDDING_MODEL,
      AI_GATEWAY_API_KEY: 'test-gw-key',
    },
    mockFetch
  );

  assert.equal(summary.feedsAttempted, 8);
  assert.equal(summary.feedsSucceeded, 8);
  assert.equal(summary.upsertedCount, 1); // deduplicated identical canonical_url across mocked feeds
  assert.equal(upsertPayload[0].canonical_url, 'https://timesofindia.indiatimes.com/business/rbi-test-1');
  assert.equal(summary.embeddedCount, 1);
  assert.equal(embeddingUpserted, true);
  assert.equal(telemetryPosted, true);
  assert.equal(typeof worker.scheduled, 'function');

  // Verify Karnataka edge helper filters strictly to Karnataka cricket/politics
  const kaFeed = await fetchKarnatakaEdgeFeed(
    'cricket',
    10,
    [],
    (async () =>
      new Response(
        `<rss><channel>
          <item>
            <title>IPL 2027: RCB buys Karnataka pacer in auction</title>
            <link>https://example.com/rcb-ka</link>
            <description>Royal Challengers Bengaluru strengthened pace depth.</description>
            <pubDate>${new Date().toUTCString()}</pubDate>
          </item>
          <item>
            <title>Chennai Super Kings announce camp</title>
            <link>https://example.com/csk</link>
            <description>Tamil Nadu cricket camp begins.</description>
            <pubDate>${new Date().toUTCString()}</pubDate>
          </item>
        </channel></rss>`,
        { status: 200 }
      )) as typeof fetch
  );
  assert.equal(kaFeed.articles.length, 1);
  assert.equal(kaFeed.articles[0].category, 'Cricket & Sports');
});

test('CORS allows localhost Browser UI and /health reports non-secret provider readiness', async () => {
  const res = await handleRequest(
    new Request('https://edge.nexis.local/v1/health', {
      headers: { Origin: 'http://localhost:8090' },
    }),
    {
      ...baseEnv,
      NEWSDATA_API_KEY: 'secret-nd',
      GNEWS_API_KEY: 'secret-gn',
      APIFY_API_KEY: 'secret-apify',
    }
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'http://localhost:8090');
  const raw = await res.text();
  assert.ok(!raw.includes('secret-nd') && !raw.includes('secret-gn') && !raw.includes('secret-apify'));
  const body = JSON.parse(raw) as {
    providers: { newsdata: boolean; gnews: boolean; serpapi: boolean; apify: boolean; rss: boolean };
  };
  assert.equal(body.providers.newsdata, true);
  assert.equal(body.providers.gnews, true);
  assert.equal(body.providers.serpapi, false);
  assert.equal(body.providers.apify, true);
  assert.equal(body.providers.rss, true);
});

test('fetchApiProviderArticles normalizes NewsData and GNews API payloads safely', async () => {
  const mockApiFetch = (async (input: string | URL) => {
    const url = String(input);
    if (url.includes('newsdata.io')) {
      return new Response(
        JSON.stringify({
          results: [
            {
              link: 'https://www.livemint.com/nd-1',
              title: 'India semiconductor design incentive plan expands',
              description: 'New capital tranche supports domestic fabless startups in Bengaluru.',
              pubDate: '2026-12-19T12:00:00Z',
              source_name: 'Mint',
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (url.includes('gnews.io')) {
      return new Response(
        JSON.stringify({
          articles: [
            {
              url: 'https://www.thehindu.com/gn-1',
              title: 'RBI signals steady liquidity operations in Q4',
              description: 'Banking liquidity remains well calibrated for growth.',
              publishedAt: '2026-12-19T13:00:00Z',
              source: { name: 'The Hindu' },
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  const res = await fetchApiProviderArticles({
    env: {
      NEWSDATA_API_KEY: 'nd-test',
      GNEWS_API_KEY: 'gn-test',
    },
    fetchImpl: mockApiFetch,
  });

  assert.equal(res.attempted, 2);
  assert.equal(res.succeeded, 2);
  assert.equal(res.items.length, 2);
  assert.ok(res.items.every((item) => item.excerpt.length <= 300));
  assert.ok(res.items.some((item) => item.publisher_name === 'Mint'));
  assert.ok(res.items.some((item) => item.publisher_name === 'The Hindu'));
});

test('fetchEdgeArticleContext extracts canonical snippet, entity context, and strict past timeline', async () => {
  const ctx = await fetchEdgeArticleContext({
    article: {
      canonical_url: 'https://www.thehindu.com/sample-story',
      title: 'Semiconductor Mission Phase 2 expands chip packaging in India',
      excerpt: 'Union Cabinet reviews packaging targets.',
      publisher_name: 'The Hindu',
      published_at: '2026-12-19T15:00:00.000Z',
    },
    env: {},
    dbPastRows: [
      {
        canonical_url: 'https://www.livemint.com/older-semicon',
        title: 'Semiconductor Mission Phase 1 approved chip packaging grants earlier',
        excerpt: 'Initial grant allocations started across three sites.',
        publisher_name: 'Mint',
        published_at: '2026-12-18T10:00:00.000Z',
      },
      {
        canonical_url: 'https://www.example.com/unrelated',
        title: 'Football federation announces friendly schedule',
        excerpt: 'Unrelated sports story.',
        publisher_name: 'Wire',
        published_at: '2026-12-18T08:00:00.000Z',
      },
    ],
    fetchImpl: (async (input: string | URL) => {
      const url = String(input);
      if (url.includes('wikipedia.org')) {
        return new Response(
          JSON.stringify({
            type: 'standard',
            title: 'Semiconductor fabrication',
            description: 'Manufacturing process for integrated circuits',
            extract: 'Semiconductor fabrication creates integrated circuits for modern electronics.',
          }),
          { status: 200 }
        );
      }
      return new Response(
        '<html><head><meta name="description" content="Updated Cabinet outlay accelerates domestic chip assembly and OSAT partnerships across India." /></head></html>',
        { status: 200 }
      );
    }) as typeof fetch,
  });

  assert.equal(ctx.matchedCount, 1);
  assert.ok(String(ctx.sourceSummary).includes('Updated Cabinet outlay'));
  assert.ok((ctx.entityContext as { title: string }).title === 'Semiconductor fabrication');
});

test('fetchEdgeArticleContext queries live Google News past RSS + Wikipedia Search fallback and orders timeline chronologically', async () => {
  const ctx = await fetchEdgeArticleContext({
    article: {
      canonical_url: 'https://www.livemint.com/news/chip-war-chest-current',
      title: 'India’s chip design play gets a ₹24,000-cr war chest',
      excerpt: 'Government expands chip-design startups incentives under Semicon 2.0.',
      publisher_name: 'Mint',
      published_at: '2026-12-19T10:00:00.000Z',
    },
    env: {},
    dbPastRows: [],
    fetchImpl: (async (input: string | URL) => {
      const url = String(input);
      if (url.includes('news.google.com/rss/search')) {
        return new Response(
          `<rss version="2.0"><channel><item>
            <title>Semiconductor policy design subsidies announced for startups - The Hindu</title>
            <link>https://www.thehindu.com/tech/earlier-semicon-design</link>
            <description>Earlier tranche of design linked semiconductor incentives launched across India.</description>
            <pubDate>Fri, 18 Dec 2026 08:00:00 GMT</pubDate>
            <source url="https://www.thehindu.com">The Hindu</source>
          </item></channel></rss>`,
          { status: 200 }
        );
      }
      if (url.includes('en.wikipedia.org/api/rest_v1/page/summary/')) {
        if (url.includes('Semiconductor_industry_in_India') || url.includes('Semiconductor%20industry%20in%20India')) {
          return new Response(
            JSON.stringify({
              type: 'standard',
              title: 'Semiconductor industry in India',
              description: 'Domestic semiconductor ecosystem',
              extract: 'India promotes semiconductor design and fabrication via the India Semiconductor Mission.',
            }),
            { status: 200 }
          );
        }
        return new Response('Not found', { status: 404 });
      }
      if (url.includes('w/api.php')) {
        return new Response(
          JSON.stringify({ query: { search: [{ title: 'Semiconductor industry in India' }] } }),
          { status: 200 }
        );
      }
      return new Response('<html></html>', { status: 200 });
    }) as typeof fetch,
  });

  assert.equal(ctx.matchedCount, 1);
  assert.ok(!String(ctx.strictQueryUsed).includes('gets'));
  assert.ok(String(ctx.strictQueryUsed).includes('semiconductor'));
  assert.equal((ctx.entityContext as { title: string }).title, 'Semiconductor industry in India');
  const tl = ctx.timeline as Array<{ isCurrent: boolean; title: string }>;
  assert.equal(tl.length, 2);
  assert.equal(tl[0].isCurrent, false);
  assert.equal(tl[1].isCurrent, true);
});
