class NexisArticle {
  const NexisArticle({
    required this.id,
    required this.canonicalUrl,
    required this.title,
    required this.excerpt,
    required this.publisherName,
    required this.publisherDomain,
    required this.regionScope,
    required this.category,
    required this.indiaImpactScore,
    required this.indiaImpactLabel,
    required this.publishedAt,
    required this.collectedAt,
    this.clusterId,
    this.aiSummary,
    this.aiKeyTakeaways = const <String>[],
    this.aiIndiaImpactAnalysis,
    this.aiGenerated = false,
    this.aiModel,
    this.similarity,
  });

  final String id;
  final String? clusterId;
  final String canonicalUrl;
  final String title;
  final String excerpt;
  final String publisherName;
  final String publisherDomain;
  final String regionScope;
  final String category;
  final int indiaImpactScore;
  final String indiaImpactLabel;
  final DateTime publishedAt;
  final DateTime collectedAt;
  final String? aiSummary;
  final List<String> aiKeyTakeaways;
  final String? aiIndiaImpactAnalysis;
  final bool aiGenerated;
  final String? aiModel;
  final double? similarity;

  bool get isIndiaFirst => regionScope == 'india';

  /// Master Prompt convenience aliases keeping existing properties intact.
  String get sourceUrl => canonicalUrl;
  String get sourceName => publisherName;

  /// Returns an India impact summary without inventing facts beyond metadata.
  String get impactSummary {
    final impact = aiIndiaImpactAnalysis?.trim() ?? '';
    if (impact.isNotEmpty) return impact;
    final summary = aiSummary?.trim() ?? '';
    if (summary.isNotEmpty) return summary;
    return excerpt;
  }

  /// Enforces permitted card-level excerpt compliance (max 140 chars).
  String safeCardExcerpt({int maxChars = 140}) {
    final normalized = excerpt.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (normalized.length <= maxChars) return normalized;
    final cutoff = maxChars > 3 ? maxChars - 3 : maxChars;
    return '${normalized.substring(0, cutoff).trimRight()}...';
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'cluster_id': clusterId,
        'canonical_url': canonicalUrl,
        'source_url': canonicalUrl,
        'title': title,
        'excerpt': excerpt,
        'publisher_name': publisherName,
        'source_name': publisherName,
        'publisher_domain': publisherDomain,
        'region_scope': regionScope,
        'category': category,
        'india_impact_score': indiaImpactScore,
        'india_impact_label': indiaImpactLabel,
        'published_at': publishedAt.toUtc().toIso8601String(),
        'collected_at': collectedAt.toUtc().toIso8601String(),
        'ai_summary': aiSummary,
        'ai_key_takeaways': aiKeyTakeaways,
        'ai_india_impact_analysis': aiIndiaImpactAnalysis,
        'ai_generated': aiGenerated,
        'ai_model': aiModel,
        'similarity': similarity,
      };

  factory NexisArticle.fromJson(Map<String, dynamic> json) {
    final rawTakeaways = json['ai_key_takeaways'];
    final takeaways = rawTakeaways is List
        ? rawTakeaways.map((Object? e) => e.toString()).toList()
        : <String>[];

    final resolvedUrl =
        (json['canonical_url'] ?? json['source_url'] ?? '').toString();
    final resolvedPublisher =
        (json['publisher_name'] ?? json['source_name'] ?? 'Unknown')
            .toString();
    final resolvedDomain = (json['publisher_domain'] ?? '').toString().isNotEmpty
        ? (json['publisher_domain'] ?? '').toString()
        : _extractDomain(resolvedUrl);

    return NexisArticle(
      id: (json['id'] ?? '').toString(),
      clusterId: json['cluster_id']?.toString(),
      canonicalUrl: resolvedUrl,
      title: (json['title'] ?? '').toString(),
      excerpt: (json['excerpt'] ?? '').toString(),
      publisherName: resolvedPublisher,
      publisherDomain: resolvedDomain,
      regionScope: (json['region_scope'] ?? 'india').toString(),
      category: (json['category'] ?? 'Policy').toString(),
      indiaImpactScore: (json['india_impact_score'] as num?)?.toInt() ?? 70,
      indiaImpactLabel:
          (json['india_impact_label'] ?? 'Direct Coverage').toString(),
      publishedAt: DateTime.tryParse((json['published_at'] ?? '').toString()) ??
          DateTime.now().toUtc(),
      collectedAt: DateTime.tryParse((json['collected_at'] ?? '').toString()) ??
          DateTime.now().toUtc(),
      aiSummary: json['ai_summary']?.toString(),
      aiKeyTakeaways: takeaways,
      aiIndiaImpactAnalysis:
          (json['ai_india_impact_analysis'] ?? json['impact_summary'])
              ?.toString(),
      aiGenerated: json['ai_generated'] == true,
      aiModel: json['ai_model']?.toString(),
      similarity: (json['similarity'] as num?)?.toDouble(),
    );
  }

  static String _extractDomain(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null || uri.host.isEmpty) return 'unknown';
    return uri.host.replaceFirst(RegExp(r'^www\.'), '');
  }
}

class NexisCluster {
  const NexisCluster({
    required this.id,
    required this.headline,
    required this.impactLevel,
    required this.impactSectors,
    required this.category,
    required this.sourceCount,
    this.indiaAngleSummary,
  });

  final String id;
  final String headline;
  final String impactLevel;
  final List<String> impactSectors;
  final String category;
  final int sourceCount;
  final String? indiaAngleSummary;

  factory NexisCluster.fromJson(Map<String, dynamic> json) {
    final sectors = json['impact_sectors'] is List
        ? (json['impact_sectors'] as List<Object?>)
            .map((Object? e) => e.toString())
            .toList()
        : <String>[];

    return NexisCluster(
      id: (json['id'] ?? '').toString(),
      headline: (json['headline'] ?? '').toString(),
      impactLevel: (json['impact_level'] ?? 'Moderate').toString(),
      impactSectors: sectors,
      category: (json['category'] ?? 'Policy').toString(),
      sourceCount: (json['source_count'] as num?)?.toInt() ?? 1,
      indiaAngleSummary: json['india_angle_summary']?.toString(),
    );
  }
}

class StoryEntityContext {
  const StoryEntityContext({
    required this.title,
    required this.extract,
    required this.url,
    this.description,
  });

  final String title;
  final String? description;
  final String extract;
  final String url;

  factory StoryEntityContext.fromJson(Map<String, dynamic> json) {
    return StoryEntityContext(
      title: (json['title'] ?? '').toString(),
      description: json['description']?.toString(),
      extract: (json['extract'] ?? '').toString(),
      url: (json['url'] ?? '').toString(),
    );
  }
}

class StoryTimelineEntry {
  const StoryTimelineEntry({
    required this.timestamp,
    required this.title,
    required this.detail,
    required this.publisher,
    required this.url,
    required this.isCurrent,
  });

  final String timestamp;
  final String title;
  final String detail;
  final String publisher;
  final String url;
  final bool isCurrent;

  factory StoryTimelineEntry.fromJson(Map<String, dynamic> json) {
    return StoryTimelineEntry(
      timestamp: (json['timestamp'] ?? '').toString(),
      title: (json['title'] ?? '').toString(),
      detail: (json['detail'] ?? '').toString(),
      publisher: (json['publisher'] ?? '').toString(),
      url: (json['url'] ?? '').toString(),
      isCurrent: json['isCurrent'] == true,
    );
  }
}

class StoryPastContext {
  const StoryPastContext({
    required this.matchedCount,
    required this.backgroundSummary,
    this.resolvedSourceUrl,
    this.sourceSummary,
    this.sourceHighlights = const <String>[],
    this.entityContext,
    this.timeline = const <StoryTimelineEntry>[],
  });

  final int matchedCount;
  final String backgroundSummary;
  final String? resolvedSourceUrl;
  final String? sourceSummary;
  final List<String> sourceHighlights;
  final StoryEntityContext? entityContext;
  final List<StoryTimelineEntry> timeline;

  factory StoryPastContext.fromJson(Map<String, dynamic> json) {
    final highlights = json['sourceHighlights'] is List
        ? (json['sourceHighlights'] as List<Object?>)
            .map((Object? e) => e.toString())
            .toList()
        : <String>[];
    final timelineRows = json['timeline'] is List
        ? (json['timeline'] as List<Object?>)
            .whereType<Map<String, dynamic>>()
            .map(StoryTimelineEntry.fromJson)
            .toList()
        : <StoryTimelineEntry>[];
    final rawEntity = json['entityContext'];

    return StoryPastContext(
      matchedCount: (json['matchedCount'] as num?)?.toInt() ?? 0,
      backgroundSummary: (json['backgroundSummary'] ?? '').toString(),
      resolvedSourceUrl: json['resolvedSourceUrl']?.toString(),
      sourceSummary: json['sourceSummary']?.toString(),
      sourceHighlights: highlights,
      entityContext: rawEntity is Map<String, dynamic>
          ? StoryEntityContext.fromJson(rawEntity)
          : null,
      timeline: timelineRows,
    );
  }
}

class KarnatakaFeedResponse {
  const KarnatakaFeedResponse({
    required this.topic,
    required this.todayCount,
    required this.articles,
  });

  final String topic;
  final int todayCount;
  final List<NexisArticle> articles;
}
