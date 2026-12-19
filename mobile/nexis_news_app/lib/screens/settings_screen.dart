// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import '../services/nexis_api_client.dart';
import '../theme/nexis_theme.dart';
import '../widgets/nexis_ui_components.dart';

class _FeedProviderSpec {
  const _FeedProviderSpec({
    required this.keyId,
    required this.name,
    required this.type,
    required this.scope,
  });

  final String keyId;
  final String name;
  final String type;
  final String scope;
}

/// Screen 5: Glassmorphic & Skeuomorphic Settings & Source Transparency Screen.
class SettingsScreen extends StatefulWidget {
  const SettingsScreen({
    super.key,
    required this.api,
    required this.themeMode,
    required this.onChangeThemeMode,
    required this.isDark,
    required this.onToggleTheme,
    required this.onOpenSearch,
  });

  final NexisApiClient api;
  final ThemeMode themeMode;
  final ValueChanged<ThemeMode> onChangeThemeMode;
  final bool isDark;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenSearch;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  static const List<_FeedProviderSpec> _apiProviders = <_FeedProviderSpec>[
    _FeedProviderSpec(
      keyId: 'newsdata',
      name: 'NewsData.io',
      type: 'Server-Side API',
      scope: 'India & Global Briefings',
    ),
    _FeedProviderSpec(
      keyId: 'gnews',
      name: 'GNews India',
      type: 'Server-Side API',
      scope: 'India Top Headlines',
    ),
    _FeedProviderSpec(
      keyId: 'apify',
      name: 'Apify News Scraper',
      type: 'Server-Side API',
      scope: 'Structured Topic Feeds',
    ),
    _FeedProviderSpec(
      keyId: 'serpapi',
      name: 'SerpAPI Google News',
      type: 'Server-Side API',
      scope: 'Real-Time Cross-Topic',
    ),
  ];

  static const List<_FeedProviderSpec> _rssFeeds = <_FeedProviderSpec>[
    _FeedProviderSpec(
      keyId: 'rss',
      name: 'The Hindu (National & Karnataka)',
      type: '24/7 Edge RSS',
      scope: 'National & Bengaluru',
    ),
    _FeedProviderSpec(
      keyId: 'rss',
      name: 'Times of India',
      type: '24/7 Edge RSS',
      scope: 'India Top Stories',
    ),
    _FeedProviderSpec(
      keyId: 'rss',
      name: 'Indian Express',
      type: '24/7 Edge RSS',
      scope: 'Policy & India Explained',
    ),
    _FeedProviderSpec(
      keyId: 'rss',
      name: 'LiveMint & Deccan Herald',
      type: 'RSS Aggregate',
      scope: 'Markets & Karnataka',
    ),
    _FeedProviderSpec(
      keyId: 'rss',
      name: 'Google News India RSS',
      type: '24/7 Edge RSS',
      scope: 'Geopolitics, Tech, Markets',
    ),
  ];

  late Future<Map<String, bool>> _statusFuture;

  @override
  void initState() {
    super.initState();
    _statusFuture = widget.api.fetchProviderStatus();
  }

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Column(
      children: [
        AceternityGlassHeader(
          isDark: widget.isDark,
          isEdgeMode: widget.api.usesEdgeRoutes,
          subtitle: 'SOURCE TRANSPARENCY & SETTINGS',
          onToggleTheme: widget.onToggleTheme,
          onTapSearch: widget.onOpenSearch,
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(14, 10, 14, 28),
            children: [
              _SettingsSectionCard(
                title: 'APPEARANCE',
                icon: Icons.palette_outlined,
                accent: c.electricCyan,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Select color theme across all hybrid surfaces',
                      style: TextStyle(fontSize: 12.5, color: c.textMuted),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: SkeuoPillButton(
                            label: 'System',
                            icon: Icons.brightness_auto_rounded,
                            selected: widget.themeMode == ThemeMode.system,
                            onTap: () =>
                                widget.onChangeThemeMode(ThemeMode.system),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: SkeuoPillButton(
                            label: 'Dark',
                            icon: Icons.dark_mode_rounded,
                            selected: widget.themeMode == ThemeMode.dark,
                            activeColor: c.indiaAmber,
                            onTap: () =>
                                widget.onChangeThemeMode(ThemeMode.dark),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: SkeuoPillButton(
                            label: 'Light',
                            icon: Icons.light_mode_rounded,
                            selected: widget.themeMode == ThemeMode.light,
                            onTap: () =>
                                widget.onChangeThemeMode(ThemeMode.light),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              _SettingsSectionCard(
                title: 'EDGE INFRASTRUCTURE',
                icon: Icons.cloud_done_outlined,
                accent: c.emeraldPositive,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CraftworkBadge(
                      label: widget.api.usesEdgeRoutes
                          ? 'Cloudflare Worker Cron (*/15m)'
                          : 'Local Gateway Mode',
                      color: widget.api.usesEdgeRoutes
                          ? c.emeraldPositive
                          : c.indiaAmber,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Active endpoint: ${widget.api.activeGatewayBase}',
                      style: TextStyle(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                        color: c.textPrimary,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              _SettingsSectionCard(
                title: 'ACTIVE NEWS SOURCES (4 APIS + RSS)',
                icon: Icons.rss_feed_rounded,
                accent: c.indiaAmber,
                child: FutureBuilder<Map<String, bool>>(
                  future: _statusFuture,
                  builder: (_, AsyncSnapshot<Map<String, bool>> snap) {
                    final statusMap = snap.data ?? const <String, bool>{};
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (final p in _apiProviders)
                          _ProviderRow(
                            spec: p.keyId == 'rss' ||
                                    !statusMap.containsKey(p.keyId)
                                ? p
                                : _FeedProviderSpec(
                                    keyId: p.keyId,
                                    name: p.name,
                                    type: statusMap[p.keyId] == true
                                        ? 'Connected'
                                        : 'Standby',
                                    scope: p.scope,
                                  ),
                            color: statusMap[p.keyId] == true
                                ? c.emeraldPositive
                                : c.electricCyan,
                          ),
                        Divider(height: 18, color: c.frostedBorder),
                        for (final r in _rssFeeds)
                          _ProviderRow(spec: r, color: c.emeraldPositive),
                      ],
                    );
                  },
                ),
              ),
              const SizedBox(height: 14),
              _SettingsSectionCard(
                title: 'SAFETY, COPYRIGHT & CREDENTIALS POLICY',
                icon: Icons.verified_user_outlined,
                accent: c.emeraldPositive,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _PolicyItem(
                      title: 'Metadata & Permitted Excerpts Only',
                      body:
                          'Nexis News strictly displays short permitted excerpts (<=140 chars on cards, <=300 chars max). Full article bodies and uncredited images are never stored or republished.',
                      color: c.textPrimary,
                      muted: c.textMuted,
                    ),
                    const SizedBox(height: 10),
                    _PolicyItem(
                      title: 'Dual Timestamps on Every Brief',
                      body:
                          'Original publisher publication time and Nexis Worker collection time are always recorded and displayed separately.',
                      color: c.textPrimary,
                      muted: c.textMuted,
                    ),
                    const SizedBox(height: 10),
                    _PolicyItem(
                      title: 'Zero Client-Side Secrets',
                      body:
                          'Supabase service_role keys and News API credentials reside solely on Cloudflare Workers & Next.js server routes — never compiled into the Android APK.',
                      color: c.textPrimary,
                      muted: c.textMuted,
                    ),
                    const SizedBox(height: 10),
                    _PolicyItem(
                      title: 'Canonical Attribution',
                      body:
                          'Every headline links directly to the original publisher URL, and AI summaries carry explicit labeling.',
                      color: c.textPrimary,
                      muted: c.textMuted,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _SettingsSectionCard extends StatelessWidget {
  const _SettingsSectionCard({
    required this.title,
    required this.icon,
    required this.accent,
    required this.child,
  });

  final String title;
  final IconData icon;
  final Color accent;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return SkeuoGlassContainer(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 16, color: accent),
              const SizedBox(width: 7),
              Expanded(
                child: Text(
                  title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11.5,
                    letterSpacing: 0.7,
                    fontWeight: FontWeight.w800,
                    color: accent,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          child,
        ],
      ),
    );
  }
}

class _ProviderRow extends StatelessWidget {
  const _ProviderRow({required this.spec, required this.color});

  final _FeedProviderSpec spec;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  spec.name,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary,
                  ),
                ),
                Text(
                  spec.scope,
                  style: TextStyle(fontSize: 11.5, color: c.textMuted),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: CraftworkBadge(label: spec.type, color: color, compact: true),
          ),
        ],
      ),
    );
  }
}

class _PolicyItem extends StatelessWidget {
  const _PolicyItem({
    required this.title,
    required this.body,
    required this.color,
    required this.muted,
  });

  final String title;
  final String body;
  final Color color;
  final Color muted;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          body,
          style: TextStyle(fontSize: 12.2, height: 1.4, color: muted),
        ),
      ],
    );
  }
}
