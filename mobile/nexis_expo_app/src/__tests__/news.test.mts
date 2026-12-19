import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CARD_EXCERPT_MAX,
  DETAIL_EXCERPT_MAX,
  clampExcerpt,
  extractClusterSearchQuery,
  formatRelativeTime,
  isRedundantExcerpt,
  normalizeWorkerArticle,
  normalizeWorkerCluster,
  stripHtmlAndCollapse,
} from '../types/news.ts';

test('stripHtmlAndCollapse removes tags and decodes common entities', () => {
  const cleaned = stripHtmlAndCollapse('<p>RBI &amp; India &quot;growth&quot; outlook</p>');
  assert.equal(cleaned, 'RBI & India "growth" outlook');
});

test('clampExcerpt obeys 140-char card and 300-char detail caps strictly', () => {
  const longText = 'India infrastructure policy expansion across Bengaluru and Mumbai corridors '.repeat(8);
  const card = clampExcerpt(longText, CARD_EXCERPT_MAX);
  const detail = clampExcerpt(longText, DETAIL_EXCERPT_MAX);

  assert.ok(card.length <= CARD_EXCERPT_MAX, `card excerpt exceeded 140 chars: ${card.length}`);
  assert.ok(detail.length <= DETAIL_EXCERPT_MAX, `detail excerpt exceeded 300 chars: ${detail.length}`);
});

test('normalizeWorkerArticle preserves separate timestamps, canonical domain, and Karnataka detection', () => {
  const article = normalizeWorkerArticle({
    id: 'ka-1',
    title: '<b>Bengaluru Metro</b> expands Yellow Line trial runs across South Karnataka',
    publisher_name: 'Deccan Herald',
    canonical_url: 'https://www.deccanherald.com/india/karnataka/bengaluru-metro-yellow-line',
    category: 'Policy',
    scope: 'india',
    excerpt: 'Trial runs begin between RV Road and Bommasandra.',
    published_at: '2026-12-19T06:00:00.000Z',
    collected_at: '2026-12-19T06:15:00.000Z',
    india_impact_score: 88,
    similarity: 0.914,
    ai_takeaways: ['Yellow Line trials started', 'Connects Electronics City hub'],
  });

  assert.equal(article.sourceName, 'Deccan Herald');
  assert.equal(article.publisherDomain, 'deccanherald.com');
  assert.equal(article.publishedAt, '2026-12-19T06:00:00.000Z');
  assert.equal(article.collectedAt, '2026-12-19T06:15:00.000Z');
  assert.notEqual(article.publishedAt, article.collectedAt);
  assert.equal(article.isKarnataka, true);
  assert.equal(article.matchScore, 91);
  assert.equal(article.impactScore, 88);
  assert.equal(article.keyTakeaways.length, 2);
});

test('formatRelativeTime handles valid and missing timestamps gracefully', () => {
  assert.equal(formatRelativeTime(null), 'Just now');
  assert.equal(formatRelativeTime('not-a-date'), 'Recent');
});

test('normalizeWorkerCluster reads real Supabase story_clusters schema fields', () => {
  const cluster = normalizeWorkerCluster({
    id: 'c1',
    headline: 'India Semicon 2.0 War Chest & Global AI Chip Supply Realignment',
    india_angle_summary: 'Domestic incentives intersect with global export controls.',
    impact_level: 'High',
    impact_sectors: ['Semiconductors', 'AI Infrastructure'],
    category: 'Tech & AI',
    source_count: 4,
    last_updated_at: '2026-12-19T01:30:22Z',
  });
  assert.equal(cluster.clusterTitle, 'India Semicon 2.0 War Chest & Global AI Chip Supply Realignment');
  assert.equal(cluster.articleCount, 4);
  assert.equal(cluster.indiaImpactScore, 90);
  assert.equal(cluster.takeaways.length, 2);
});

test('isRedundantExcerpt detects headline-duplicate excerpts cleanly', () => {
  assert.equal(isRedundantExcerpt('Karnataka Land Row', 'Karnataka Land Row'), true);
  assert.equal(isRedundantExcerpt('Karnataka Land Row', 'Minister responds to assembly panel today.'), false);
});

test('normalizeWorkerArticle supports region_scope, ai_key_takeaways, and ai_india_impact_analysis', () => {
  const globalItem = normalizeWorkerArticle({
    id: 'g-1',
    title: 'US semiconductor tariff revision',
    publisher_name: 'Mint',
    canonical_url: 'https://www.livemint.com/news/test',
    region_scope: 'global_india_impact',
    category: 'Tech & AI',
    ai_key_takeaways: ['Takeaway 1', 'Takeaway 2'],
    ai_india_impact_analysis: 'Potential Indian supply chain benefit.',
    published_at: '2026-12-19T01:00:00Z',
    collected_at: '2026-12-19T01:15:00Z',
  });
  assert.equal(globalItem.scope, 'global_india_impact');
  assert.equal(globalItem.keyTakeaways.length, 2);
  assert.equal(globalItem.impactReason, 'Potential Indian supply chain benefit.');
});

test('extractClusterSearchQuery returns concise high-signal keyword for FTS & live search', () => {
  const q1 = extractClusterSearchQuery({
    id: 'c2',
    clusterTitle: 'Union Mine Safety Probe, Electoral Roll Policy & Internal Security Actions',
    category: 'Policy',
    scope: 'india',
    articleCount: 3,
    indiaImpactScore: 86,
    impactReason: '',
    summaryText: '',
    takeaways: ['Mining & Safety', 'Governance'],
    sourceDomains: [],
    updatedAt: '2026-12-19T06:00:00Z',
  });
  assert.equal(q1, 'Mine');

  const q2 = extractClusterSearchQuery({
    id: 'c1',
    clusterTitle: 'India Semicon 2.0 War Chest & Global AI Chip Supply Realignment',
    category: 'Tech & AI',
    scope: 'india',
    articleCount: 4,
    indiaImpactScore: 90,
    impactReason: '',
    summaryText: '',
    takeaways: ['Semiconductors'],
    sourceDomains: [],
    updatedAt: '2026-12-19T01:30:22Z',
  });
  assert.equal(q2, 'Semicon');
});
