import 'dart:ui';
// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'screens/bookmarks_screen.dart';
import 'screens/home_screen.dart';
import 'screens/karnataka_screen.dart';
import 'screens/search_screen.dart';
import 'screens/settings_screen.dart';
import 'services/bookmarks_store.dart';
import 'services/nexis_api_client.dart';
import 'theme/nexis_theme.dart';
import 'widgets/nexis_ui_components.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final bookmarks = BookmarksStore();
  await bookmarks.init();
  runApp(NexisNewsApp(bookmarksStore: bookmarks));
}

class NexisNewsApp extends StatefulWidget {
  const NexisNewsApp({
    super.key,
    this.apiClient,
    this.bookmarksStore,
  });

  final NexisApiClient? apiClient;
  final BookmarksStore? bookmarksStore;

  @override
  State<NexisNewsApp> createState() => _NexisNewsAppState();
}

class _NexisNewsAppState extends State<NexisNewsApp> {
  ThemeMode _themeMode = ThemeMode.dark;
  late final BookmarksStore _ownedBookmarks = BookmarksStore();

  BookmarksStore get _bookmarks => widget.bookmarksStore ?? _ownedBookmarks;

  @override
  void initState() {
    super.initState();
    if (widget.bookmarksStore == null) {
      _ownedBookmarks.init();
    }
  }

  @override
  void dispose() {
    _ownedBookmarks.dispose();
    super.dispose();
  }

  void _toggleTheme() {
    setState(() {
      final currentlyDark = _themeMode == ThemeMode.dark ||
          (_themeMode == ThemeMode.system &&
              WidgetsBinding.instance.platformDispatcher.platformBrightness ==
                  Brightness.dark);
      _themeMode = currentlyDark ? ThemeMode.light : ThemeMode.dark;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Nexis News — India Intelligence',
      debugShowCheckedModeBanner: false,
      themeMode: _themeMode,
      theme: NexisTheme.light(),
      darkTheme: NexisTheme.dark(),
      builder: (BuildContext ctx, Widget? child) {
        if (child == null) return const SizedBox.shrink();
        return LayoutBuilder(
          builder: (BuildContext _, BoxConstraints constraints) {
            if (constraints.maxWidth < 600) return child;
            final isDark = Theme.of(ctx).brightness == Brightness.dark;
            return ColoredBox(
              color:
                  isDark ? const Color(0xFF04060A) : const Color(0xFFE2E8F0),
              child: Center(
                child: Container(
                  width: 440,
                  height: (constraints.maxHeight - 24).clamp(560.0, 900.0),
                  clipBehavior: Clip.antiAlias,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(30),
                    border: Border.all(
                      color: isDark
                          ? const Color(0xFF26334D)
                          : const Color(0xFFCBD5E1),
                      width: 1.5,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(
                          alpha: isDark ? 0.65 : 0.16,
                        ),
                        blurRadius: 42,
                        offset: const Offset(0, 16),
                      ),
                    ],
                  ),
                  child: MediaQuery(
                    data: MediaQuery.of(ctx).copyWith(
                      size: const Size(440, 860),
                    ),
                    child: child,
                  ),
                ),
              ),
            );
          },
        );
      },
      home: NexisHomeShell(
        themeMode: _themeMode,
        onToggleTheme: _toggleTheme,
        onChangeThemeMode: (ThemeMode mode) =>
            setState(() => _themeMode = mode),
        apiClient: widget.apiClient,
        bookmarksStore: _bookmarks,
      ),
    );
  }
}

class NexisHomeShell extends StatefulWidget {
  const NexisHomeShell({
    super.key,
    required this.themeMode,
    required this.onToggleTheme,
    required this.onChangeThemeMode,
    this.apiClient,
    this.bookmarksStore,
  });

  final ThemeMode themeMode;
  final VoidCallback onToggleTheme;
  final ValueChanged<ThemeMode> onChangeThemeMode;
  final NexisApiClient? apiClient;
  final BookmarksStore? bookmarksStore;

  @override
  State<NexisHomeShell> createState() => _NexisHomeShellState();
}

class _NexisHomeShellState extends State<NexisHomeShell> {
  late final NexisApiClient _api;
  late final BookmarksStore _bookmarks;
  int _navIndex = 0;

  @override
  void initState() {
    super.initState();
    _api = widget.apiClient ?? NexisApiClient();
    _bookmarks = widget.bookmarksStore ?? BookmarksStore();
  }

  bool get _isDark =>
      Theme.of(context).brightness == Brightness.dark ||
      widget.themeMode == ThemeMode.dark;

  @override
  Widget build(BuildContext context) {
    final c = NexisColors.of(context);

    final pages = <Widget>[
      HomeScreen(
        api: _api,
        bookmarks: _bookmarks,
        isDark: _isDark,
        onToggleTheme: widget.onToggleTheme,
        onOpenSearch: () => setState(() => _navIndex = 2),
        onOpenKarnataka: () => setState(() => _navIndex = 1),
      ),
      KarnatakaScreen(
        api: _api,
        bookmarks: _bookmarks,
        isDark: _isDark,
        onToggleTheme: widget.onToggleTheme,
        onOpenSearch: () => setState(() => _navIndex = 2),
      ),
      SearchScreen(
        api: _api,
        bookmarks: _bookmarks,
        isDark: _isDark,
        onToggleTheme: widget.onToggleTheme,
      ),
      BookmarksScreen(
        api: _api,
        bookmarks: _bookmarks,
        isDark: _isDark,
        onToggleTheme: widget.onToggleTheme,
        onOpenSearch: () => setState(() => _navIndex = 2),
        onBrowseFeed: () => setState(() => _navIndex = 0),
      ),
      SettingsScreen(
        api: _api,
        themeMode: widget.themeMode,
        onChangeThemeMode: widget.onChangeThemeMode,
        isDark: _isDark,
        onToggleTheme: widget.onToggleTheme,
        onOpenSearch: () => setState(() => _navIndex = 2),
      ),
    ];

    return Scaffold(
      extendBody: false,
      body: NexisAmbientCanvas(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 220),
          switchInCurve: Curves.easeOutCubic,
          switchOutCurve: Curves.easeInCubic,
          child: KeyedSubtree(
            key: ValueKey<int>(_navIndex),
            child: NexisAmbientCanvas(child: pages[_navIndex]),
          ),
        ),
      ),
      bottomNavigationBar: ClipRect(
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
          child: Container(
            decoration: BoxDecoration(
              color: c.glassFill,
              border: Border(top: BorderSide(color: c.frostedBorder)),
            ),
            child: AnimatedBuilder(
              animation: _bookmarks,
              builder: (_, __) => NavigationBar(
                backgroundColor: Colors.transparent,
                elevation: 0,
                indicatorColor: c.electricCyan.withValues(alpha: 0.2),
                selectedIndex: _navIndex,
                onDestinationSelected: (int index) =>
                    setState(() => _navIndex = index),
                destinations: <NavigationDestination>[
                  const NavigationDestination(
                    icon: Icon(Icons.newspaper_outlined),
                    selectedIcon: Icon(Icons.newspaper_rounded),
                    label: 'Feed',
                  ),
                  const NavigationDestination(
                    icon: Icon(Icons.location_on_outlined),
                    selectedIcon: Icon(Icons.location_on_rounded),
                    label: 'Karnataka',
                  ),
                  const NavigationDestination(
                    icon: Icon(Icons.search_rounded),
                    selectedIcon: Icon(Icons.manage_search_rounded),
                    label: 'Search',
                  ),
                  NavigationDestination(
                    icon: _bookmarks.count > 0
                        ? Badge.count(
                            count: _bookmarks.count,
                            child: const Icon(Icons.bookmarks_outlined),
                          )
                        : const Icon(Icons.bookmarks_outlined),
                    selectedIcon: const Icon(Icons.bookmarks_rounded),
                    label: 'Saved',
                  ),
                  const NavigationDestination(
                    icon: Icon(Icons.tune_outlined),
                    selectedIcon: Icon(Icons.tune_rounded),
                    label: 'Settings',
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
