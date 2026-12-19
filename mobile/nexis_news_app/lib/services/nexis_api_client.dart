import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/article.dart';

/// Top-level isolate-safe parser for article list responses (compute-compatible).
List<NexisArticle> parseArticlesPayload(String rawBody) {
  final decoded = jsonDecode(rawBody);
  if (decoded is! Map<String, dynamic>) return const <NexisArticle>[];
  final Object? rawList = decoded['articles'] ?? decoded['results'];
  if (rawList is! List<Object?>) return const <NexisArticle>[];
  return rawList
      .whereType<Map<String, dynamic>>()
      .map<NexisArticle>(NexisArticle.fromJson)
      .toList();
}

/// Top-level isolate-safe parser for story clusters (compute-compatible).
List<NexisCluster> parseClustersPayload(String rawBody) {
  final decoded = jsonDecode(rawBody);
  if (decoded is! Map<String, dynamic>) return const <NexisCluster>[];
  final Object? rawList = decoded['clusters'];
  if (rawList is! List<Object?>) return const <NexisCluster>[];
  return rawList
      .whereType<Map<String, dynamic>>()
      .map<NexisCluster>(NexisCluster.fromJson)
      .toList();
}

/// Top-level parser for Karnataka feed telemetry + articles.
KarnatakaFeedResponse parseKarnatakaPayload(String rawBody) {
  final decoded = jsonDecode(rawBody);
  if (decoded is! Map<String, dynamic>) {
    return const KarnatakaFeedResponse(
      topic: 'all',
      todayCount: 0,
      articles: <NexisArticle>[],
    );
  }
  final Object? rawList = decoded['articles'];
  final articles = rawList is List<Object?>
      ? rawList
          .whereType<Map<String, dynamic>>()
          .map<NexisArticle>(NexisArticle.fromJson)
          .toList()
      : const <NexisArticle>[];

  return KarnatakaFeedResponse(
    topic: (decoded['topic'] ?? 'all').toString(),
    todayCount: (decoded['todayCount'] as num?)?.toInt() ?? articles.length,
    articles: articles,
  );
}

/// Server-only gateway client: connects strictly to the 24/7 Cloudflare Worker
/// Edge Cache (`NEXIS_EDGE_URL`, `/v1/*`) or Next.js API gateway (`NEXIS_API_BASE_URL`, `/api/*`).
/// Zero Supabase service-role secrets or API provider keys are ever shipped in the APK.
class NexisApiClient {
  NexisApiClient({
    String? baseUrl,
    String? edgeUrl,
    bool? useEdgeWorkerRoutes,
    http.Client? httpClient,
  })  : baseUrl = (baseUrl ??
                const String.fromEnvironment(
                  'NEXIS_API_BASE_URL',
                  defaultValue: 'http://10.0.2.2:3000',
                ))
            .replaceAll(RegExp(r'/$'), ''),
        edgeUrl = (edgeUrl ??
                const String.fromEnvironment(
                  'NEXIS_EDGE_URL',
                  defaultValue: 'https://nexis-edge.nexis-edge-worker.workers.dev',
                ))
            .replaceAll(RegExp(r'/$'), ''),
        _explicitEdgeMode = useEdgeWorkerRoutes,
        _client = httpClient ?? http.Client();

  final String baseUrl;
  final String edgeUrl;
  final bool? _explicitEdgeMode;
  final http.Client _client;

  String get activeGatewayBase => edgeUrl.isNotEmpty ? edgeUrl : baseUrl;

  bool get usesEdgeRoutes {
    if (_explicitEdgeMode != null) return _explicitEdgeMode;
    return edgeUrl.isNotEmpty || baseUrl.contains('.workers.dev');
  }

  String _routePrefix(String endpoint) {
    final clean = endpoint.replaceFirst(RegExp(r'^/'), '');
    return usesEdgeRoutes ? '/v1/$clean' : '/api/$clean';
  }

  Future<List<NexisArticle>> fetchFeed({
    String scope = 'all',
    String category = 'All',
    int limit = 24,
  }) async {
    final uri = Uri.parse('$activeGatewayBase${_routePrefix('feed')}').replace(
      queryParameters: <String, String>{
        if (scope != 'all') 'scope': scope,
        if (category != 'All') 'category': category,
        'limit': '$limit',
      },
    );

    final res = await _client
        .get(uri, headers: const <String, String>{'Accept': 'application/json'})
        .timeout(const Duration(seconds: 12));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Feed fetch failed (${res.statusCode})');
    }

    return compute(parseArticlesPayload, res.body);
  }

  Future<KarnatakaFeedResponse> fetchKarnatakaFeed({
    String topic = 'all',
    int limit = 18,
  }) async {
    final uri =
        Uri.parse('$activeGatewayBase${_routePrefix('karnataka')}').replace(
      queryParameters: <String, String>{
        'topic': topic,
        'limit': '$limit',
      },
    );

    final res = await _client
        .get(uri, headers: const <String, String>{'Accept': 'application/json'})
        .timeout(const Duration(seconds: 14));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Karnataka feed fetch failed (${res.statusCode})');
    }

    return compute(parseKarnatakaPayload, res.body);
  }

  Future<List<NexisArticle>> semanticSearch({
    required String query,
    String scope = 'all',
  }) async {
    final uri = Uri.parse('$activeGatewayBase${_routePrefix('search')}');
    final res = await _client
        .post(
          uri,
          headers: const <String, String>{
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: jsonEncode(<String, Object?>{
            'query': query,
            if (scope != 'all') 'scope': scope,
            'limit': 16,
            if (!usesEdgeRoutes) 'includeGoogleNews': true,
          }),
        )
        .timeout(const Duration(seconds: 15));

    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Search failed (${res.statusCode})');
    }

    return compute(parseArticlesPayload, res.body);
  }

  Future<List<NexisCluster>> fetchClusters() async {
    final uri = Uri.parse('$activeGatewayBase${_routePrefix('clusters')}');
    final res = await _client
        .get(uri, headers: const <String, String>{'Accept': 'application/json'})
        .timeout(const Duration(seconds: 12));
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw Exception('Clusters fetch failed (${res.statusCode})');
    }

    return compute(parseClustersPayload, res.body);
  }

  Future<Map<String, bool>> fetchProviderStatus() async {
    final uri = Uri.parse('$activeGatewayBase${_routePrefix('health')}');
    try {
      final res = await _client
          .get(uri, headers: const <String, String>{'Accept': 'application/json'})
          .timeout(const Duration(seconds: 6));
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return const <String, bool>{};
      }
      final decoded = jsonDecode(res.body);
      if (decoded is Map<String, dynamic> && decoded['providers'] is Map) {
        final rawProviders = decoded['providers'] as Map<Object?, Object?>;
        return rawProviders.map<String, bool>(
          (Object? k, Object? v) => MapEntry(k.toString(), v == true),
        );
      }
      return const <String, bool>{};
    } catch (_) {
      return const <String, bool>{};
    }
  }

  Future<StoryPastContext?> fetchArticleContext(NexisArticle article) async {
    final targetBase = activeGatewayBase;
    if (targetBase.isEmpty) return null;
    final uri = Uri.parse('$targetBase${_routePrefix('article-context')}');
    try {
      final res = await _client
          .post(
            uri,
            headers: const <String, String>{
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: jsonEncode(<String, Object?>{
              'id': article.id,
              'cluster_id': article.clusterId,
              'canonical_url': article.canonicalUrl,
              'publisher_domain': article.publisherDomain,
              'title': article.title,
              'excerpt': article.excerpt,
              'publisher_name': article.publisherName,
              'published_at': article.publishedAt.toUtc().toIso8601String(),
              'ai_summary': article.aiSummary,
            }),
          )
          .timeout(const Duration(seconds: 18));
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return null;
      }
      final decoded = jsonDecode(res.body);
      if (decoded is Map<String, dynamic>) {
        return StoryPastContext.fromJson(decoded);
      }
      return null;
    } catch (_) {
      return null;
    }
  }
}
