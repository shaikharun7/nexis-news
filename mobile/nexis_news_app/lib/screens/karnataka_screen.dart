// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import '../models/article.dart';
import '../services/bookmarks_store.dart';
import '../services/nexis_api_client.dart';
import '../theme/nexis_theme.dart';
import '../widgets/nexis_ui_components.dart';
import 'article_detail_screen.dart';

/// Dedicated Karnataka Live Desk screen wired to /v1/karnataka or /api/karnataka.
class KarnatakaScreen extends StatefulWidget {
  const KarnatakaScreen({
    super.key,
    required this.api,
    required this.bookmarks,
    required this.isDark,
    required this.onToggleTheme,
    required this.onOpenSearch,
  });

  final NexisApiClient api;
  final BookmarksStore bookmarks;
  final bool isDark;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenSearch;

  @override
  State<KarnatakaScreen> createState() => _KarnatakaScreenState();
}

class _KarnatakaScreenState extends State<KarnatakaScreen> {
  static const List<(String id, String label)> _topics = <(String, String)>[
    ('all', 'All Today'),
    ('politics', 'Politics'),
    ('cricket', 'Cricket & Sports'),
    ('civic', 'Civic & Weather'),
    ('business_tech', 'Business & Tech'),
  ];

  String _topic = 'all';
  int _todayCount = 0;
  bool _loading = true;
  String? _error;
  List<NexisArticle> _articles = const <NexisArticle>[];

  @override
  void initState() {
    super.initState();
    _loadKarnataka();
  }

  Future<void> _loadKarnataka({String? topic}) async {
    final target = topic ?? _topic;
    setState(() {
      _topic = target;
      _loading = true;
      _error = null;
    });
    try {
      final res = await widget.api.fetchKarnatakaFeed(topic: target);
      if (!mounted) return;
      setState(() {
        _todayCount = res.todayCount;
        _articles = res.articles;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Column(
      children: [
        AceternityGlassHeader(
          isDark: widget.isDark,
          isEdgeMode: widget.api.usesEdgeRoutes,
          subtitle: 'KARNATAKA REGIONAL DESK',
          onToggleTheme: widget.onToggleTheme,
          onTapSearch: widget.onOpenSearch,
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 2),
          child: Row(
            children: [
              Icon(Icons.location_city_rounded, size: 18, color: c.indiaAmber),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Karnataka Live & Today',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14.5,
                    color: c.textPrimary,
                  ),
                ),
              ),
              CraftworkBadge(
                label: '$_todayCount today',
                color: c.emeraldPositive,
                compact: true,
              ),
            ],
          ),
        ),
        SizedBox(
          height: 50,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount: _topics.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (_, int i) {
              final entry = _topics[i];
              return SkeuoPillButton(
                label: entry.$2,
                selected: _topic == entry.$1,
                activeColor: c.indiaAmber,
                onTap: () => _loadKarnataka(topic: entry.$1),
              );
            },
          ),
        ),
        Expanded(
          child: AnimatedBuilder(
            animation: widget.bookmarks,
            builder: (_, __) {
              if (_loading) {
                return const Center(child: CircularProgressIndicator());
              }
              if (_error != null) {
                return NexisStateBanner(
                  icon: Icons.location_off_outlined,
                  title: 'Karnataka feed error',
                  subtitle: _error!,
                  actionLabel: 'Retry',
                  onAction: () => _loadKarnataka(),
                );
              }
              if (_articles.isEmpty) {
                return NexisStateBanner(
                  icon: Icons.newspaper_outlined,
                  title: 'No Karnataka stories for this topic right now',
                  subtitle: 'Pull down to check for regional updates.',
                  actionLabel: 'Refresh',
                  onAction: () => _loadKarnataka(),
                );
              }

              return RefreshIndicator(
                onRefresh: () => _loadKarnataka(),
                child: ListView.separated(
                  padding: const EdgeInsets.fromLTRB(14, 4, 14, 24),
                  itemCount: _articles.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, int i) {
                    final item = _articles[i];
                    return CraftworkStoryCard(
                      article: item,
                      isBookmarked: widget.bookmarks.isBookmarked(item),
                      onTap: () => ArticleDetailScreen.show(
                        context,
                        article: item,
                        api: widget.api,
                        bookmarks: widget.bookmarks,
                      ),
                      onToggleBookmark: () => widget.bookmarks.toggle(item),
                      onShare: () => shareNexisStory(item),
                    );
                  },
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}
