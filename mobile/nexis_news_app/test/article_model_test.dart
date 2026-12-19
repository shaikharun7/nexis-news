import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:nexis_news_app/models/article.dart';
import 'package:nexis_news_app/services/bookmarks_store.dart';
import 'package:nexis_news_app/services/nexis_api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test(
    'NexisArticle supports canonical_url/source_url aliases and dual timestamps',
    () {
      final article = NexisArticle.fromJson(<String, dynamic>{
        'id': 'art-1',
        'source_url': 'https://www.livemint.com/news/sample',
        'title': 'India chip incentives update',
        'excerpt': 'Permitted short excerpt only.',
        'source_name': 'Mint',
        'region_scope': 'india',
        'category': 'Tech & AI',
        'india_impact_score': 94,
        'india_impact_label': 'Direct Policy',
        'ai_generated': true,
        'ai_key_takeaways': <String>['Point A', 'Point B'],
        'published_at': '2026-12-19T01:30:22.000Z',
        'collected_at': '2026-12-19T06:15:00.000Z',
      });

      expect(article.isIndiaFirst, isTrue);
      expect(article.canonicalUrl, 'https://www.livemint.com/news/sample');
      expect(article.publisherName, 'Mint');
      expect(article.publisherDomain, 'livemint.com');
      expect(article.indiaImpactScore, 94);
      expect(article.aiKeyTakeaways.length, 2);
      expect(article.publishedAt.isBefore(article.collectedAt), isTrue);
    },
  );

  test(
    'NexisApiClient routes /v1/* on Cloudflare Worker Edge and parses Karnataka/clusters',
    () async {
      final requestedPaths = <String>[];
      final mockClient = MockClient((http.Request request) async {
        requestedPaths.add(request.url.path);
        if (request.url.path == '/v1/feed') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'articles': <Map<String, dynamic>>[
                <String, dynamic>{
                  'id': 'a1',
                  'canonical_url': 'https://www.thehindu.com/india/story-1',
                  'title': 'RBI policy stance update',
                  'excerpt': 'Short permitted summary.',
                  'publisher_name': 'The Hindu',
                  'publisher_domain': 'thehindu.com',
                  'region_scope': 'india',
                  'category': 'Economy',
                  'india_impact_score': 88,
                  'india_impact_label': 'Direct Policy',
                  'published_at': '2026-12-19T05:00:00.000Z',
                  'collected_at': '2026-12-19T05:15:00.000Z',
                },
              ],
            }),
            200,
          );
        }
        if (request.url.path == '/v1/karnataka') {
          expect(request.url.queryParameters['topic'], 'cricket');
          return http.Response(
            jsonEncode(<String, dynamic>{
              'topic': 'cricket',
              'todayCount': 1,
              'articles': <Map<String, dynamic>>[
                <String, dynamic>{
                  'id': 'k1',
                  'canonical_url': 'https://example.com/rcb-ksca',
                  'title': 'KSCA honours Karnataka cricketers',
                  'excerpt': 'Bengaluru event celebrates Ranji legends.',
                  'publisher_name': 'Sportstar',
                  'publisher_domain': 'sportstar.thehindu.com',
                  'region_scope': 'india',
                  'category': 'Cricket & Sports',
                  'india_impact_score': 78,
                  'india_impact_label': 'Direct Coverage',
                  'published_at': '2026-12-19T06:00:00.000Z',
                  'collected_at': '2026-12-19T06:05:00.000Z',
                },
              ],
            }),
            200,
          );
        }
        if (request.url.path == '/v1/clusters') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'clusters': <Map<String, dynamic>>[
                <String, dynamic>{
                  'id': 'c1',
                  'headline': 'India Semiconductor Mission Phase 2',
                  'impact_level': 'High',
                  'impact_sectors': <String>['Semiconductors'],
                  'category': 'Tech & AI',
                  'source_count': 4,
                },
              ],
            }),
            200,
          );
        }
        return http.Response('{"error":"not_found"}', 404);
      });

      final client = NexisApiClient(
        edgeUrl: 'https://nexis-edge.example.workers.dev',
        baseUrl: 'http://10.0.2.2:3000',
        httpClient: mockClient,
      );

      expect(client.usesEdgeRoutes, isTrue);
      final feed = await client.fetchFeed();
      final karnataka = await client.fetchKarnatakaFeed(topic: 'cricket');
      final clusters = await client.fetchClusters();

      expect(feed.length, 1);
      expect(feed.first.title, 'RBI policy stance update');
      expect(karnataka.todayCount, 1);
      expect(karnataka.articles.first.category, 'Cricket & Sports');
      expect(clusters.first.sourceCount, 4);
      expect(
        requestedPaths,
        <String>['/v1/feed', '/v1/karnataka', '/v1/clusters'],
      );
    },
  );

  test(
    'NexisArticle enforces 140-char excerpt cap and BookmarksStore persists JSON',
    () async {
      SharedPreferences.setMockInitialValues(<String, Object>{});
      final longExcerpt = List<String>.filled(35, 'semiconductor').join(' ');
      final article = NexisArticle.fromJson(<String, dynamic>{
        'id': 'art-long',
        'source_url': 'https://indianexpress.com/article/tech/sample',
        'title': 'Fab policy milestone',
        'excerpt': longExcerpt,
        'source_name': 'Indian Express',
        'region_scope': 'india',
        'category': 'Tech & AI',
        'impact_summary': 'Boosts domestic wafer packaging supply chains.',
        'published_at': '2026-12-19T02:00:00.000Z',
        'collected_at': '2026-12-19T02:15:00.000Z',
      });

      expect(article.sourceUrl, 'https://indianexpress.com/article/tech/sample');
      expect(article.sourceName, 'Indian Express');
      expect(article.safeCardExcerpt(maxChars: 140).length <= 140, isTrue);
      expect(
        article.impactSummary,
        'Boosts domestic wafer packaging supply chains.',
      );

      final storeA = BookmarksStore();
      await storeA.init();
      final added = await storeA.toggle(article);
      expect(added, isTrue);
      expect(storeA.isBookmarked(article), isTrue);

      final storeB = BookmarksStore();
      await storeB.init();
      expect(storeB.count, 1);
      expect(storeB.items.first.title, 'Fab policy milestone');
    },
  );
}
