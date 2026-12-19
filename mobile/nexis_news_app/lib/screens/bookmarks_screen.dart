// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import '../services/bookmarks_store.dart';
import '../services/nexis_api_client.dart';
import '../theme/nexis_theme.dart';
import '../widgets/nexis_ui_components.dart';
import 'article_detail_screen.dart';

/// Screen 4: Tactile Stack Saved Stories Screen with Swipe-to-Dismiss.
class BookmarksScreen extends StatelessWidget {
  const BookmarksScreen({
    super.key,
    required this.api,
    required this.bookmarks,
    required this.isDark,
    required this.onToggleTheme,
    required this.onOpenSearch,
    required this.onBrowseFeed,
  });

  final NexisApiClient api;
  final BookmarksStore bookmarks;
  final bool isDark;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenSearch;
  final VoidCallback onBrowseFeed;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Column(
      children: [
        AceternityGlassHeader(
          isDark: isDark,
          isEdgeMode: api.usesEdgeRoutes,
          subtitle: 'OFFLINE TACTILE BRIEFING DECK',
          onToggleTheme: onToggleTheme,
          onTapSearch: onOpenSearch,
        ),
        Expanded(
          child: AnimatedBuilder(
            animation: bookmarks,
            builder: (_, __) {
              final items = bookmarks.items;
              if (items.isEmpty) {
                return NexisStateBanner(
                  icon: Icons.bookmarks_outlined,
                  title: 'No saved stories yet',
                  subtitle:
                      'Bookmark any intelligence brief to access permitted metadata & takeaways offline.',
                  actionLabel: 'Browse Feed',
                  onAction: onBrowseFeed,
                );
              }
              return Column(
                children: [
                  // Tactile Stack Deck Status Bar
                  Padding(
                    padding: const EdgeInsets.fromLTRB(14, 6, 14, 4),
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: [
                        if (items.length > 1)
                          Positioned(
                            left: 10,
                            right: 10,
                            bottom: -5,
                            child: Container(
                              height: 16,
                              decoration: BoxDecoration(
                                color: c.surfaceElevated,
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: c.frostedBorder),
                              ),
                            ),
                          ),
                        SkeuoGlassContainer(
                          borderRadius: 16,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 10,
                          ),
                          child: Row(
                            children: [
                              Icon(
                                Icons.offline_pin_rounded,
                                size: 17,
                                color: c.emeraldPositive,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  '${items.length} saved for offline review',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: c.textPrimary,
                                  ),
                                ),
                              ),
                              SkeuoPillButton(
                                label: 'Clear all',
                                selected: false,
                                onTap: bookmarks.clear,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Expanded(
                    child: ListView.separated(
                      padding: const EdgeInsets.fromLTRB(14, 4, 14, 24),
                      itemCount: items.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (BuildContext ctx, int index) {
                        final item = items[index];
                        final keyId = item.id.isNotEmpty
                            ? item.id
                            : '${item.canonicalUrl}-$index';
                        return Dismissible(
                          key: ValueKey<String>('bookmark-$keyId'),
                          direction: DismissDirection.endToStart,
                          background: Container(
                            alignment: Alignment.centerRight,
                            padding: const EdgeInsets.symmetric(horizontal: 20),
                            decoration: BoxDecoration(
                              color: Colors.redAccent.withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: Colors.redAccent.withValues(alpha: 0.5),
                              ),
                            ),
                            child: const Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  'Remove',
                                  style: TextStyle(
                                    color: Colors.redAccent,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                SizedBox(width: 6),
                                Icon(
                                  Icons.delete_outline_rounded,
                                  color: Colors.redAccent,
                                ),
                              ],
                            ),
                          ),
                          onDismissed: (_) async {
                            final removed = await bookmarks.removeAt(index);
                            if (removed == null || !ctx.mounted) return;
                            ScaffoldMessenger.of(ctx)
                              ..clearSnackBars()
                              ..showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'Removed "${removed.title}"',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  action: SnackBarAction(
                                    label: 'Undo',
                                    onPressed: () =>
                                        bookmarks.insertAt(index, removed),
                                  ),
                                ),
                              );
                          },
                          child: CraftworkStoryCard(
                            article: item,
                            isBookmarked: true,
                            onTap: () => ArticleDetailScreen.show(
                              context,
                              article: item,
                              api: api,
                              bookmarks: bookmarks,
                            ),
                            onToggleBookmark: () => bookmarks.toggle(item),
                            onShare: () => shareNexisStory(item),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ],
    );
  }
}
