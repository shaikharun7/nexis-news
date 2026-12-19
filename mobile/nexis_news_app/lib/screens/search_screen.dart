// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import '../models/article.dart';
import '../services/bookmarks_store.dart';
import '../services/nexis_api_client.dart';
import '../theme/nexis_theme.dart';
import '../widgets/nexis_ui_components.dart';
import 'article_detail_screen.dart';

/// Screen 3: Skeuomorphic Debossed Semantic Search & Intelligence Screen.
class SearchScreen extends StatefulWidget {
  const SearchScreen({
    super.key,
    required this.api,
    required this.bookmarks,
    required this.isDark,
    required this.onToggleTheme,
  });

  final NexisApiClient api;
  final BookmarksStore bookmarks;
  final bool isDark;
  final VoidCallback onToggleTheme;

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  static const List<String> _trendingQueries = <String>[
    'Semiconductor Fab India',
    'RBI Monetary Policy',
    'India US Trade Tariffs',
    'Karnataka Tech Corridor',
    'UPI Cross-Border Expansion',
  ];

  final TextEditingController _controller = TextEditingController();
  final FocusNode _focusNode = FocusNode();
  bool _focused = false;
  String _scope = 'all';
  bool _searching = false;
  bool _hasSearched = false;
  String? _error;
  List<NexisArticle> _results = const <NexisArticle>[];

  @override
  void initState() {
    super.initState();
    _focusNode.addListener(() {
      if (mounted) setState(() => _focused = _focusNode.hasFocus);
    });
  }

  @override
  void dispose() {
    _focusNode.dispose();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _executeSearch(String raw) async {
    final q = raw.trim();
    if (q.isEmpty) return;
    _controller.text = q;
    FocusScope.of(context).unfocus();

    setState(() {
      _searching = true;
      _hasSearched = true;
      _error = null;
    });

    try {
      final list = await widget.api.semanticSearch(query: q, scope: _scope);
      if (!mounted) return;
      setState(() {
        _results = list;
        _searching = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _searching = false;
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
          subtitle: 'PGVECTOR SEMANTIC SEARCH',
          onToggleTheme: widget.onToggleTheme,
          onTapSearch: () => _executeSearch(_controller.text),
        ),
        // Skeuomorphic Debossed "Sunken" Search Field
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
          child: SkeuoGlassContainer(
            debossed: true,
            borderRadius: 16,
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
            accentGlow: _focused ? c.electricCyan : null,
            child: TextField(
              controller: _controller,
              focusNode: _focusNode,
              textInputAction: TextInputAction.search,
              onSubmitted: _executeSearch,
              style: TextStyle(color: c.textPrimary, fontSize: 14),
              decoration: InputDecoration(
                border: InputBorder.none,
                hintText: 'Semantic search across India & global briefs...',
                hintStyle: TextStyle(fontSize: 13.5, color: c.textMuted),
                prefixIcon: Icon(
                  Icons.auto_awesome_rounded,
                  size: 19,
                  color: c.electricCyan,
                ),
                suffixIcon: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (_controller.text.isNotEmpty)
                      IconButton(
                        tooltip: 'Clear query',
                        onPressed: () {
                          setState(() {
                            _controller.clear();
                            _results = const <NexisArticle>[];
                            _hasSearched = false;
                            _error = null;
                          });
                        },
                        icon: Icon(Icons.close_rounded, color: c.textMuted),
                      ),
                    SkeuoTactileIconButton(
                      tooltip: 'Run semantic search',
                      icon: Icons.arrow_forward_rounded,
                      color: c.electricCyan,
                      active: _controller.text.trim().isNotEmpty,
                      boxSize: 32,
                      onTap: () => _executeSearch(_controller.text),
                    ),
                  ],
                ),
              ),
              onChanged: (_) => setState(() {}),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          child: Row(
            children: [
              Expanded(
                child: SkeuoPillButton(
                  label: 'All',
                  selected: _scope == 'all',
                  onTap: () {
                    setState(() => _scope = 'all');
                    if (_controller.text.trim().isNotEmpty) {
                      _executeSearch(_controller.text);
                    }
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: SkeuoPillButton(
                  label: 'India',
                  selected: _scope == 'india',
                  activeColor: c.indiaAmber,
                  onTap: () {
                    setState(() => _scope = 'india');
                    if (_controller.text.trim().isNotEmpty) {
                      _executeSearch(_controller.text);
                    }
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: SkeuoPillButton(
                  label: 'Global',
                  selected: _scope == 'global_india_impact',
                  activeColor: c.electricCyan,
                  onTap: () {
                    setState(() => _scope = 'global_india_impact');
                    if (_controller.text.trim().isNotEmpty) {
                      _executeSearch(_controller.text);
                    }
                  },
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: [
              Icon(Icons.trending_up_rounded, size: 15, color: c.indiaAmber),
              const SizedBox(width: 6),
              Text(
                'TRENDING INTELLIGENCE',
                style: TextStyle(
                  fontSize: 10.5,
                  letterSpacing: 0.7,
                  fontWeight: FontWeight.w800,
                  color: c.textMuted,
                ),
              ),
            ],
          ),
        ),
        SizedBox(
          height: 48,
          child: ListView.separated(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            scrollDirection: Axis.horizontal,
            itemCount: _trendingQueries.length,
            separatorBuilder: (_, __) => const SizedBox(width: 8),
            itemBuilder: (_, int i) {
              final topic = _trendingQueries[i];
              return SkeuoPillButton(
                label: topic,
                icon: Icons.bolt_rounded,
                selected: _controller.text.trim() == topic,
                onTap: () => _executeSearch(topic),
              );
            },
          ),
        ),
        Expanded(
          child: AnimatedBuilder(
            animation: widget.bookmarks,
            builder: (_, __) {
              if (_searching) {
                return const Center(child: CircularProgressIndicator());
              }
              if (_error != null) {
                return NexisStateBanner(
                  icon: Icons.error_outline_rounded,
                  title: 'Semantic search failed',
                  subtitle: _error!,
                  actionLabel: 'Retry',
                  onAction: () => _executeSearch(_controller.text),
                );
              }
              if (!_hasSearched) {
                return const NexisStateBanner(
                  icon: Icons.manage_search_rounded,
                  title: 'Ask Nexis Semantic Search',
                  subtitle:
                      'Search across India national, regional, and global impact coverage powered by pgvector.',
                );
              }
              if (_results.isEmpty) {
                return const NexisStateBanner(
                  icon: Icons.search_off_rounded,
                  title: 'No matching stories found',
                  subtitle:
                      'Try broader phrasing or tap one of the trending queries above.',
                );
              }

              return ListView.separated(
                padding: const EdgeInsets.fromLTRB(14, 6, 14, 24),
                itemCount: _results.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (_, int i) {
                  final item = _results[i];
                  return CraftworkStoryCard(
                    article: item,
                    showSimilarityBadge: true,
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
              );
            },
          ),
        ),
      ],
    );
  }
}
