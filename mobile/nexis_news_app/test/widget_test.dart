import 'dart:convert';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:nexis_news_app/main.dart';
import 'package:nexis_news_app/services/bookmarks_store.dart';
import 'package:nexis_news_app/services/nexis_api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> _settleIsolateWork(WidgetTester tester) async {
  for (var i = 0; i < 30; i++) {
    await tester.runAsync(() async {
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await tester.pump();
    if (find.byType(CircularProgressIndicator).evaluate().isEmpty) {
      break;
    }
  }
  await tester.pumpAndSettle();
}

void main() {
  testWidgets(
    'NexisNewsApp navigates all 5 mobile screens + Karnataka Desk without overflow',
    (WidgetTester tester) async {
      tester.view.physicalSize = const Size(390, 844);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      SharedPreferences.setMockInitialValues(<String, Object>{});
      final bookmarks = BookmarksStore();
      await bookmarks.init();

      final mockClient = MockClient((http.Request request) async {
        if (request.url.path == '/v1/feed') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'articles': <Map<String, dynamic>>[
                <String, dynamic>{
                  'id': 'a-1',
                  'canonical_url': 'https://www.thehindu.com/news/sample',
                  'title': 'India semiconductor fab corridor update',
                  'excerpt': 'Permitted summary for mobile spotlight hero.',
                  'publisher_name': 'The Hindu',
                  'publisher_domain': 'thehindu.com',
                  'region_scope': 'india',
                  'category': 'Tech & AI',
                  'india_impact_score': 92,
                  'india_impact_label': 'Direct Policy',
                  'ai_india_impact_analysis':
                      'Strengthens Gujarat and Assam wafer assembly timelines.',
                  'ai_key_takeaways': <String>[
                    'Cabinet clears domestic foundry co-investment.',
                    'Supply chain partners target 2027 packaging runs.',
                    'Canonical attribution preserved via The Hindu.',
                  ],
                  'published_at': '2026-12-19T05:00:00.000Z',
                  'collected_at': '2026-12-19T05:15:00.000Z',
                },
                <String, dynamic>{
                  'id': 'a-2',
                  'canonical_url': 'https://www.livemint.com/markets/sample-2',
                  'title': 'RBI holds liquidity corridor steady for Q4',
                  'excerpt':
                      'Monetary policy panel focuses on inflation glide path.',
                  'publisher_name': 'Mint',
                  'publisher_domain': 'livemint.com',
                  'region_scope': 'india',
                  'category': 'Economy',
                  'india_impact_score': 86,
                  'india_impact_label': 'Macro Watch',
                  'published_at': '2026-12-19T04:00:00.000Z',
                  'collected_at': '2026-12-19T04:15:00.000Z',
                },
              ],
            }),
            200,
          );
        }
        if (request.url.path == '/v1/karnataka') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'topic': 'all',
              'todayCount': 1,
              'articles': <Map<String, dynamic>>[
                <String, dynamic>{
                  'id': 'k-1',
                  'canonical_url': 'https://www.deccanherald.com/karnataka/sample',
                  'title': 'Bengaluru metro phase expansion update',
                  'excerpt': 'State infrastructure update for Karnataka.',
                  'publisher_name': 'Deccan Herald',
                  'publisher_domain': 'deccanherald.com',
                  'region_scope': 'india',
                  'category': 'Civic & Weather',
                  'india_impact_score': 82,
                  'india_impact_label': 'Karnataka Today',
                  'published_at': '2026-12-19T06:00:00.000Z',
                  'collected_at': '2026-12-19T06:05:00.000Z',
                },
              ],
            }),
            200,
          );
        }
        if (request.url.path == '/v1/search') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'articles': <Map<String, dynamic>>[
                <String, dynamic>{
                  'id': 's-1',
                  'canonical_url': 'https://indianexpress.com/article/semicon',
                  'title': 'Semiconductor Fab India supply agreement',
                  'excerpt': 'Semantic search vector hit on wafer corridor.',
                  'publisher_name': 'Indian Express',
                  'publisher_domain': 'indianexpress.com',
                  'region_scope': 'india',
                  'category': 'Tech & AI',
                  'similarity': 0.94,
                  'published_at': '2026-12-19T05:30:00.000Z',
                  'collected_at': '2026-12-19T05:45:00.000Z',
                },
              ],
            }),
            200,
          );
        }
        if (request.url.path == '/v1/health') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'status': 'ok',
              'providers': <String, bool>{
                'newsdata': true,
                'gnews': true,
                'apify': true,
                'serpapi': false,
                'rss': true,
              },
            }),
            200,
          );
        }
        if (request.url.path == '/v1/article-context') {
          return http.Response(
            jsonEncode(<String, dynamic>{
              'matchedCount': 1,
              'backgroundSummary':
                  'Earlier India Semicon 2.0 grants expanded chip design incentives.',
              'sourceSummary':
                  'Live Worker context: Cabinet expands semiconductor packaging.',
              'sourceHighlights': <String>[
                'Cabinet clears domestic foundry co-investment.',
                'Supply chain partners target 2027 packaging runs.',
              ],
              'entityContext': <String, dynamic>{
                'title': 'Semiconductor fabrication',
                'extract': 'Integrated circuit manufacturing process.',
                'url': 'https://en.wikipedia.org/wiki/Semiconductor_device_fabrication',
              },
              'timeline': <Object>[],
            }),
            200,
          );
        }
        return http.Response('{"articles":[]}', 200);
      });

      final api = NexisApiClient(
        edgeUrl: 'https://nexis-edge.nexis-edge-worker.workers.dev',
        httpClient: mockClient,
      );

      // Screen 1: Home Feed
      await tester.pumpWidget(
        NexisNewsApp(apiClient: api, bookmarksStore: bookmarks),
      );
      await _settleIsolateWork(tester);

      expect(find.text('EDGE 24/7'), findsOneWidget);
      expect(
        find.text('India semiconductor fab corridor update'),
        findsOneWidget,
      );
      expect(find.text('RBI holds liquidity corridor steady for Q4'), findsOneWidget);

      // Toggle Grid View (Smooth UI layout morph)
      await tester.tap(find.byIcon(Icons.grid_view_rounded));
      await tester.pumpAndSettle();
      expect(find.byIcon(Icons.view_agenda_outlined), findsOneWidget);

      // Screen 2: Story Detail Drawer
      await tester.tap(find.text('India semiconductor fab corridor update'));
      await _settleIsolateWork(tester);
      expect(find.text('AI KEY TAKEAWAYS'), findsOneWidget);
      expect(
        find.text('AI-assisted analysis based on permitted excerpts.'),
        findsOneWidget,
      );
      expect(find.text('INDIA IMPACT ASSESSMENT'), findsOneWidget);
      expect(
        find.text('View original story on The Hindu'),
        findsOneWidget,
      );

      // Bookmark from detail screen then go Back
      await tester.tap(find.byTooltip('Save bookmark'));
      await tester.pumpAndSettle();
      await tester.tap(find.byIcon(Icons.arrow_back_rounded));
      await tester.pumpAndSettle();

      // Preserved Karnataka Desk
      await tester.tap(find.text('Karnataka'));
      await tester.pump();
      await _settleIsolateWork(tester);
      expect(
        find.text('Bengaluru metro phase expansion update'),
        findsOneWidget,
      );

      // Screen 3: Search Screen
      await tester.tap(find.text('Search'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Semiconductor Fab India'));
      await tester.pump();
      await _settleIsolateWork(tester);
      expect(find.text('94% Match'), findsOneWidget);
      expect(
        find.text('Semiconductor Fab India supply agreement'),
        findsOneWidget,
      );

      // Screen 4: Bookmarks Screen + Swipe-to-Dismiss
      await tester.tap(find.text('Saved'));
      await tester.pumpAndSettle();
      expect(
        find.text('India semiconductor fab corridor update'),
        findsOneWidget,
      );
      await tester.drag(
        find.text('India semiconductor fab corridor update'),
        const Offset(-500, 0),
      );
      await tester.pumpAndSettle();
      expect(find.text('No saved stories yet'), findsOneWidget);

      // Screen 5: Settings & Source Transparency + Theme Toggle
      await tester.tap(find.text('Settings'));
      await tester.pumpAndSettle();
      expect(find.text('ACTIVE NEWS SOURCES (4 APIS + RSS)'), findsOneWidget);
      expect(find.text('NewsData.io'), findsOneWidget);
      expect(find.text('Connected'), findsAtLeastNWidgets(3));
      await tester.tap(find.byKey(const Key('header_theme_toggle')));
      await tester.pumpAndSettle();
      expect(
        find.descendant(
          of: find.byKey(const Key('header_theme_toggle')),
          matching: find.byIcon(Icons.dark_mode_rounded),
        ),
        findsOneWidget,
      );
    },
  );
}
