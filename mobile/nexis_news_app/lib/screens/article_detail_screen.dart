import 'dart:ui';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/article.dart';
import '../services/bookmarks_store.dart';
import '../services/nexis_api_client.dart';
import '../theme/nexis_theme.dart';
import '../widgets/nexis_ui_components.dart';

/// Screen 2: Slide-up Frosted Glass + Skeuomorphic Story Detail Drawer.
class ArticleDetailScreen extends StatefulWidget {
  const ArticleDetailScreen({
    super.key,
    required this.article,
    required this.api,
    required this.bookmarks,
    this.scrollController,
  });

  final NexisArticle article;
  final NexisApiClient api;
  final BookmarksStore bookmarks;
  final ScrollController? scrollController;

  static Future<void> show(
    BuildContext context, {
    required NexisArticle article,
    required NexisApiClient api,
    required BookmarksStore bookmarks,
  }) {
    final c = NexisColors.of(context);
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black.withValues(alpha: 0.62),
      builder: (_) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.92,
        minChildSize: 0.6,
        maxChildSize: 0.98,
        builder: (_, ScrollController scrollCtrl) => ClipRRect(
          borderRadius: const BorderRadius.vertical(top: Radius.circular(26)),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 20, sigmaY: 20),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: c.glassFill,
                borderRadius:
                    const BorderRadius.vertical(top: Radius.circular(26)),
                border: Border(top: BorderSide(color: c.frostedBorder)),
              ),
              child: ArticleDetailScreen(
                article: article,
                api: api,
                bookmarks: bookmarks,
                scrollController: scrollCtrl,
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  State<ArticleDetailScreen> createState() => _ArticleDetailScreenState();
}

class _ArticleDetailScreenState extends State<ArticleDetailScreen> {
  StoryPastContext? _pastContext;
  bool _loadingContext = true;

  @override
  void initState() {
    super.initState();
    _loadContext();
  }

  Future<void> _loadContext() async {
    final result = await widget.api.fetchArticleContext(widget.article);
    if (!mounted) return;
    setState(() {
      _pastContext = result;
      _loadingContext = false;
    });
  }

  List<String> _buildTakeaways(NexisArticle article) {
    final richHighlights = _pastContext?.sourceHighlights ?? const <String>[];
    if (richHighlights.isNotEmpty) {
      return richHighlights.take(3).toList();
    }
    if (article.aiKeyTakeaways.isNotEmpty) {
      return article.aiKeyTakeaways.take(3).toList();
    }
    return <String>[
      'Reported by ${article.sourceName} under ${article.category}.',
      article.isIndiaFirst
          ? 'Classified as primary India-first domestic intelligence.'
          : 'Tagged under Global developments with potential India relevance.',
      'Attribution links directly to ${article.publisherDomain}; permitted excerpts only.',
    ];
  }

  String _enforcePermittedExcerpt(String raw) {
    final clean = raw.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (clean.length <= 300) return clean;
    return '${clean.substring(0, 297).trimRight()}...';
  }

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    final article = widget.article;
    final fmt = DateFormat('dd MMM yyyy, HH:mm');
    final accent = article.isIndiaFirst ? c.indiaAmber : c.electricCyan;

    final effectiveUrl =
        (_pastContext?.resolvedSourceUrl?.trim().isNotEmpty ?? false)
            ? _pastContext!.resolvedSourceUrl!
            : article.canonicalUrl;

    final rawExcerpt =
        (_pastContext?.sourceSummary?.trim().isNotEmpty ?? false)
            ? _pastContext!.sourceSummary!
            : article.excerpt;
    final displayExcerpt = _enforcePermittedExcerpt(rawExcerpt);

    final takeaways = _buildTakeaways(article);

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 10, bottom: 6),
          child: Container(
            width: 44,
            height: 5,
            decoration: BoxDecoration(
              color: c.frostedBorder,
              borderRadius: BorderRadius.circular(3),
            ),
          ),
        ),
        // Top Tactile Skeuo-Glass Action Bar
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Row(
            children: [
              SkeuoTactileIconButton(
                tooltip: 'Back',
                icon: Icons.arrow_back_rounded,
                color: c.textPrimary,
                onTap: () => Navigator.of(context).maybePop(),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  article.sourceName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                    color: c.textPrimary,
                  ),
                ),
              ),
              AnimatedBuilder(
                animation: widget.bookmarks,
                builder: (_, __) {
                  final saved = widget.bookmarks.isBookmarked(article);
                  return SkeuoTactileIconButton(
                    tooltip: saved ? 'Remove bookmark' : 'Save bookmark',
                    icon: saved
                        ? Icons.bookmark_rounded
                        : Icons.bookmark_border_rounded,
                    active: saved,
                    color: saved ? c.indiaAmber : c.textPrimary,
                    onTap: () => widget.bookmarks.toggle(article),
                  );
                },
              ),
              const SizedBox(width: 8),
              SkeuoTactileIconButton(
                tooltip: 'Share story',
                icon: Icons.ios_share_rounded,
                color: c.textPrimary,
                onTap: () => shareNexisStory(article),
              ),
              const SizedBox(width: 8),
              SkeuoPillButton(
                label: 'Source',
                icon: Icons.open_in_new_rounded,
                selected: true,
                onTap: () => openCanonicalSource(effectiveUrl),
              ),
            ],
          ),
        ),
        Divider(height: 1, color: c.frostedBorder),
        Expanded(
          child: ListView(
            controller: widget.scrollController,
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  CraftworkBadge(
                    label: article.isIndiaFirst
                        ? 'INDIA FOCUS'
                        : 'GLOBAL IMPACT ON INDIA',
                    color: accent,
                    icon: Icons.public_rounded,
                  ),
                  CraftworkBadge(
                    label: article.category,
                    color: c.electricCyan,
                  ),
                  CraftworkBadge(
                    label:
                        '${article.indiaImpactLabel} · ${article.indiaImpactScore}/100',
                    color: c.emeraldPositive,
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Text(
                article.title,
                style: TextStyle(
                  fontSize: 20.5,
                  height: 1.28,
                  fontWeight: FontWeight.w800,
                  color: c.textPrimary,
                ),
              ),
              const SizedBox(height: 10),
              InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () => openCanonicalSource(effectiveUrl),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 12,
                        backgroundColor: accent.withValues(alpha: 0.2),
                        child: Text(
                          article.sourceName.isNotEmpty
                              ? article.sourceName[0].toUpperCase()
                              : 'N',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            color: accent,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'View original story on ${article.sourceName}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: c.electricCyan,
                            decoration: TextDecoration.underline,
                            decorationColor: c.electricCyan,
                          ),
                        ),
                      ),
                      Icon(
                        Icons.north_east_rounded,
                        size: 16,
                        color: c.electricCyan,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // AI Takeaways Panel (Spell UI + Debossed Skeuomorphic Inner Frame)
              SkeuoGlassContainer(
                accentGlow: c.electricCyan,
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(
                          Icons.auto_awesome_rounded,
                          size: 16,
                          color: c.electricCyan,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'AI KEY TAKEAWAYS',
                            style: TextStyle(
                              fontSize: 11.5,
                              letterSpacing: 0.7,
                              fontWeight: FontWeight.w800,
                              color: c.electricCyan,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'AI-assisted analysis based on permitted excerpts.',
                      style: TextStyle(
                        fontSize: 11,
                        fontStyle: FontStyle.italic,
                        color: c.textMuted,
                      ),
                    ),
                    const SizedBox(height: 10),
                    SkeuoGlassContainer(
                      debossed: true,
                      borderRadius: 14,
                      padding: const EdgeInsets.fromLTRB(12, 4, 12, 12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          for (var i = 0; i < takeaways.length; i++)
                            SpellBulletReveal(
                              index: i,
                              text: takeaways[i],
                              accentColor: c.electricCyan,
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // India Impact Assessment Luminous Glass Panel
              SkeuoGlassContainer(
                accentGlow: c.indiaAmber,
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Icon(Icons.flag_rounded, size: 16, color: c.indiaAmber),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            'INDIA IMPACT ASSESSMENT',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 11.5,
                              letterSpacing: 0.7,
                              fontWeight: FontWeight.w800,
                              color: c.indiaAmber,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      article.impactSummary,
                      style: TextStyle(
                        fontSize: 13.5,
                        height: 1.45,
                        color: c.textPrimary,
                      ),
                    ),
                    if (_loadingContext) ...[
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          SizedBox(
                            width: 13,
                            height: 13,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: c.electricCyan,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Loading source context & background...',
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style:
                                  TextStyle(fontSize: 12, color: c.textMuted),
                            ),
                          ),
                        ],
                      ),
                    ],
                    if (_pastContext?.entityContext != null) ...[
                      Divider(height: 22, color: c.frostedBorder),
                      Text(
                        'Reference: ${_pastContext!.entityContext!.title}',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                          color: c.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _pastContext!.entityContext!.extract,
                        style: TextStyle(
                          fontSize: 12.5,
                          height: 1.42,
                          color: c.textMuted,
                        ),
                      ),
                    ],
                    if (_pastContext != null &&
                        _pastContext!.backgroundSummary.isNotEmpty) ...[
                      Divider(height: 22, color: c.frostedBorder),
                      Text(
                        'Historical Context (${_pastContext!.matchedCount} related)',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 13,
                          color: c.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _pastContext!.backgroundSummary,
                        style: TextStyle(
                          fontSize: 12.5,
                          height: 1.42,
                          color: c.textMuted,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Permitted Excerpt Body (<=300 chars compliance)
              SkeuoGlassContainer(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'PERMITTED EXCERPT (MAX 300 CHARS)',
                      style: TextStyle(
                        fontSize: 11,
                        letterSpacing: 0.7,
                        fontWeight: FontWeight.w800,
                        color: c.textMuted,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      displayExcerpt,
                      style: TextStyle(
                        fontSize: 14,
                        height: 1.5,
                        color: c.textPrimary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Debossed Dual Timestamp & Attribution Table
              SkeuoGlassContainer(
                debossed: true,
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'SOURCE & INGESTION TIMESTAMPS',
                      style: TextStyle(
                        fontSize: 11,
                        letterSpacing: 0.7,
                        fontWeight: FontWeight.w800,
                        color: c.textMuted,
                      ),
                    ),
                    const SizedBox(height: 10),
                    _MetadataRow(label: 'Publisher', value: article.sourceName),
                    _MetadataRow(
                        label: 'Domain', value: article.publisherDomain),
                    _MetadataRow(
                      label: 'Published At',
                      value: '${fmt.format(article.publishedAt.toLocal())} (Local)',
                    ),
                    _MetadataRow(
                      label: 'Collected At',
                      value: '${fmt.format(article.collectedAt.toLocal())} (Nexis)',
                    ),
                    _MetadataRow(
                      label: 'AI Model',
                      value: article.aiModel ?? 'Nexis Edge Synthesizer',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              SizedBox(
                width: double.infinity,
                child: SkeuoPillButton(
                  label: 'View original story on ${article.sourceName}',
                  icon: Icons.open_in_new_rounded,
                  selected: true,
                  onTap: () => openCanonicalSource(effectiveUrl),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _MetadataRow extends StatelessWidget {
  const _MetadataRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 104,
            child: Text(
              label,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: c.textMuted,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: c.textPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
