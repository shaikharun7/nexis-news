import 'dart:ui';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import '../models/article.dart';
import '../services/bookmarks_store.dart';
import '../services/nexis_api_client.dart';
import '../theme/nexis_theme.dart';
import '../widgets/nexis_ui_components.dart';
import 'article_detail_screen.dart';

class _FeedFilterPill {
  const _FeedFilterPill({
    required this.label,
    required this.scope,
    required this.category,
  });

  final String label;
  final String scope;
  final String category;
}

/// Screen 1: Hybrid Glassmorphic & Skeuomorphic Home Intelligence Feed.
class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.api,
    required this.bookmarks,
    required this.isDark,
    required this.onToggleTheme,
    required this.onOpenSearch,
    this.onOpenKarnataka,
  });

  final NexisApiClient api;
  final BookmarksStore bookmarks;
  final bool isDark;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenSearch;
  final VoidCallback? onOpenKarnataka;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  static const List<_FeedFilterPill> _filters = <_FeedFilterPill>[
    _FeedFilterPill(label: 'All Intelligence', scope: 'all', category: 'All'),
    _FeedFilterPill(label: 'India National', scope: 'india', category: 'All'),
    _FeedFilterPill(
      label: 'Global Impact',
      scope: 'global_india_impact',
      category: 'All',
    ),
    _FeedFilterPill(
      label: 'Tech & Markets',
      scope: 'all',
      category: 'Tech & AI',
    ),
    _FeedFilterPill(label: 'Economy', scope: 'all', category: 'Economy'),
    _FeedFilterPill(label: 'Policy', scope: 'all', category: 'Policy'),
    _FeedFilterPill(label: 'Geopolitics', scope: 'all', category: 'Geopolitics'),
    _FeedFilterPill(label: 'Defence', scope: 'all', category: 'Defence'),
  ];

  int _selectedFilterIndex = 0;
  bool _isGridMode = false;
  bool _loading = true;
  String? _error;
  List<NexisArticle> _articles = const <NexisArticle>[];

  @override
  void initState() {
    super.initState();
    _loadFeed();
  }

  Future<void> _loadFeed() async {
    final pill = _filters[_selectedFilterIndex];
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final list = await widget.api.fetchFeed(
        scope: pill.scope,
        category: pill.category,
      );
      if (!mounted) return;
      setState(() {
        _articles = list;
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

  Future<void> _openClustersDrawer() async {
    final c = NexisColors.of(context);
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (_) => ClipRRect(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
          child: Container(
            decoration: BoxDecoration(
              color: c.glassFill,
              border: Border(top: BorderSide(color: c.frostedBorder)),
            ),
            child: FutureBuilder<List<NexisCluster>>(
              future: widget.api.fetchClusters(),
              builder: (_, AsyncSnapshot<List<NexisCluster>> snap) {
                if (snap.connectionState == ConnectionState.waiting) {
                  return const SizedBox(
                    height: 240,
                    child: Center(child: CircularProgressIndicator()),
                  );
                }
                if (snap.hasError) {
                  return SizedBox(
                    height: 240,
                    child: NexisStateBanner(
                      icon: Icons.hub_outlined,
                      title: 'Clusters unavailable',
                      subtitle: snap.error.toString(),
                    ),
                  );
                }
                final clusters = snap.data ?? const <NexisCluster>[];
                if (clusters.isEmpty) {
                  return const SizedBox(
                    height: 220,
                    child: NexisStateBanner(
                      icon: Icons.hub_outlined,
                      title: 'No active story clusters',
                      subtitle: 'Multi-source clusters appear as ingestion syncs.',
                    ),
                  );
                }
                return ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: clusters.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, int i) {
                    final cluster = clusters[i];
                    return SkeuoGlassContainer(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Wrap(
                            spacing: 8,
                            children: [
                              CraftworkBadge(
                                label: '${cluster.sourceCount} Sources',
                                color: c.electricCyan,
                                compact: true,
                              ),
                              CraftworkBadge(
                                label: cluster.impactLevel,
                                color: c.indiaAmber,
                                compact: true,
                              ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          Text(
                            cluster.headline,
                            style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 14.5,
                              color: c.textPrimary,
                            ),
                          ),
                          if (cluster.indiaAngleSummary != null) ...[
                            const SizedBox(height: 5),
                            Text(
                              cluster.indiaAngleSummary!,
                              style: TextStyle(fontSize: 12.5, color: c.textMuted),
                            ),
                          ],
                        ],
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Column(
      children: [
        AceternityGlassHeader(
          isDark: widget.isDark,
          isEdgeMode: widget.api.usesEdgeRoutes,
          onToggleTheme: widget.onToggleTheme,
          onTapSearch: widget.onOpenSearch,
          isGridMode: _isGridMode,
          onToggleViewMode: () => setState(() => _isGridMode = !_isGridMode),
          onTapNotifications: _openClustersDrawer,
        ),
        // Tactile Skeuomorphic Horizontal Category Pills
        SizedBox(
          height: 50,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount:
                _filters.length + (widget.onOpenKarnataka != null ? 1 : 0),
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (_, int i) {
              if (widget.onOpenKarnataka != null && i == _filters.length) {
                return SkeuoPillButton(
                  label: 'Karnataka Live',
                  icon: Icons.location_on_rounded,
                  selected: false,
                  activeColor: c.indiaAmber,
                  onTap: widget.onOpenKarnataka!,
                );
              }
              final filter = _filters[i];
              return SkeuoPillButton(
                label: filter.label,
                selected: _selectedFilterIndex == i,
                onTap: () {
                  if (_selectedFilterIndex == i) return;
                  setState(() => _selectedFilterIndex = i);
                  _loadFeed();
                },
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
                  icon: Icons.cloud_off_rounded,
                  title: 'Unable to load Intelligence Feed',
                  subtitle: _error!,
                  actionLabel: 'Retry',
                  onAction: _loadFeed,
                );
              }
              if (_articles.isEmpty) {
                return NexisStateBanner(
                  icon: Icons.newspaper_rounded,
                  title: 'No matching stories yet',
                  subtitle:
                      'Pull down to refresh or switch category filter pills.',
                  actionLabel: 'Refresh',
                  onAction: _loadFeed,
                );
              }

              final hero = _articles.first;
              final rest = _articles.length > 1
                  ? _articles.sublist(1)
                  : const <NexisArticle>[];

              return RefreshIndicator(
                onRefresh: _loadFeed,
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 240),
                  child: CustomScrollView(
                    key: ValueKey<String>(
                      '${_filters[_selectedFilterIndex].label}-$_isGridMode-${_articles.length}',
                    ),
                    slivers: [
                      // Spell UI Glassmorphic Live Ticker Bar
                      SliverPadding(
                        padding: const EdgeInsets.fromLTRB(14, 4, 14, 8),
                        sliver: SliverToBoxAdapter(
                          child: SkeuoGlassContainer(
                            debossed: true,
                            borderRadius: 12,
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 8,
                                  height: 8,
                                  decoration: BoxDecoration(
                                    color: c.emeraldPositive,
                                    shape: BoxShape.circle,
                                    boxShadow: [
                                      BoxShadow(
                                        color: c.emeraldPositive
                                            .withValues(alpha: 0.7),
                                        blurRadius: 6,
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                CraftworkBadge(
                                  label: 'LIVE WIRE',
                                  color: c.electricCyan,
                                  compact: true,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: SpellTypewriterText(
                                    text:
                                        '${hero.sourceName}: ${hero.title}',
                                    maxLines: 1,
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      color: c.textPrimary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      // 3D Interactive Spotlight Hero
                      SliverPadding(
                        padding: const EdgeInsets.fromLTRB(14, 0, 14, 12),
                        sliver: SliverToBoxAdapter(
                          child: AceternitySpotlightHero(
                            article: hero,
                            isBookmarked: widget.bookmarks.isBookmarked(hero),
                            onTap: () => ArticleDetailScreen.show(
                              context,
                              article: hero,
                              api: widget.api,
                              bookmarks: widget.bookmarks,
                            ),
                            onToggleBookmark: () => widget.bookmarks.toggle(hero),
                            onShare: () => shareNexisStory(hero),
                          ),
                        ),
                      ),
                      if (rest.isNotEmpty)
                        SliverPadding(
                          padding: const EdgeInsets.fromLTRB(14, 0, 14, 24),
                          sliver: _isGridMode
                              ? SliverGrid(
                                  gridDelegate:
                                      const SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: 2,
                                    mainAxisSpacing: 10,
                                    crossAxisSpacing: 10,
                                    mainAxisExtent: 232,
                                  ),
                                  delegate: SliverChildBuilderDelegate(
                                    (_, int i) {
                                      final item = rest[i];
                                      return CraftworkStoryCard(
                                        article: item,
                                        compactGrid: true,
                                        isBookmarked:
                                            widget.bookmarks.isBookmarked(item),
                                        onTap: () => ArticleDetailScreen.show(
                                          context,
                                          article: item,
                                          api: widget.api,
                                          bookmarks: widget.bookmarks,
                                        ),
                                        onToggleBookmark: () =>
                                            widget.bookmarks.toggle(item),
                                        onShare: () => shareNexisStory(item),
                                      );
                                    },
                                    childCount: rest.length,
                                  ),
                                )
                              : SliverList.separated(
                                  itemCount: rest.length,
                                  separatorBuilder: (_, __) =>
                                      const SizedBox(height: 10),
                                  itemBuilder: (_, int i) {
                                    final item = rest[i];
                                    return CraftworkStoryCard(
                                      article: item,
                                      isBookmarked:
                                          widget.bookmarks.isBookmarked(item),
                                      onTap: () => ArticleDetailScreen.show(
                                        context,
                                        article: item,
                                        api: widget.api,
                                        bookmarks: widget.bookmarks,
                                      ),
                                      onToggleBookmark: () =>
                                          widget.bookmarks.toggle(item),
                                      onShare: () => shareNexisStory(item),
                                    );
                                  },
                                ),
                        ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}
