import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/article.dart';

/// Persists offline-accessible bookmarked stories (metadata & permitted excerpts only).
class BookmarksStore extends ChangeNotifier {
  BookmarksStore({List<NexisArticle>? initialArticles})
      : _items = List<NexisArticle>.from(
          initialArticles ?? const <NexisArticle>[],
        );

  static const String _storageKey = 'nexis_saved_articles_v1';

  final List<NexisArticle> _items;
  SharedPreferences? _prefs;
  bool _initialized = false;

  List<NexisArticle> get items => List<NexisArticle>.unmodifiable(_items);
  int get count => _items.length;
  bool get isInitialized => _initialized;

  Future<void> init([SharedPreferences? overridePrefs]) async {
    if (_initialized && overridePrefs == null) return;
    try {
      _prefs = overridePrefs ?? await SharedPreferences.getInstance();
      final raw = _prefs?.getString(_storageKey);
      if (raw != null && raw.trim().isNotEmpty) {
        final decoded = jsonDecode(raw);
        if (decoded is List<Object?>) {
          _items
            ..clear()
            ..addAll(
              decoded
                  .whereType<Map<String, dynamic>>()
                  .map<NexisArticle>(NexisArticle.fromJson),
            );
        }
      }
    } catch (_) {
      // Keep in-memory state cleanly if storage is unavailable in tests.
    }
    _initialized = true;
    notifyListeners();
  }

  bool isBookmarked(NexisArticle article) {
    final urlKey = article.canonicalUrl.trim().toLowerCase();
    return _items.any(
      (NexisArticle item) =>
          (article.id.isNotEmpty && item.id == article.id) ||
          (urlKey.isNotEmpty &&
              item.canonicalUrl.trim().toLowerCase() == urlKey),
    );
  }

  Future<bool> toggle(NexisArticle article) async {
    final idx = _indexOfArticle(article);
    if (idx >= 0) {
      _items.removeAt(idx);
      await _persist();
      notifyListeners();
      return false;
    }
    _items.insert(0, article);
    await _persist();
    notifyListeners();
    return true;
  }

  Future<NexisArticle?> removeAt(int index) async {
    if (index < 0 || index >= _items.length) return null;
    final removed = _items.removeAt(index);
    await _persist();
    notifyListeners();
    return removed;
  }

  Future<void> insertAt(int index, NexisArticle article) async {
    if (isBookmarked(article)) return;
    final clamped = index.clamp(0, _items.length);
    _items.insert(clamped, article);
    await _persist();
    notifyListeners();
  }

  Future<void> clear() async {
    _items.clear();
    await _persist();
    notifyListeners();
  }

  int _indexOfArticle(NexisArticle article) {
    final urlKey = article.canonicalUrl.trim().toLowerCase();
    return _items.indexWhere(
      (NexisArticle item) =>
          (article.id.isNotEmpty && item.id == article.id) ||
          (urlKey.isNotEmpty &&
              item.canonicalUrl.trim().toLowerCase() == urlKey),
    );
  }

  Future<void> _persist() async {
    try {
      final prefs = _prefs ?? await SharedPreferences.getInstance();
      _prefs = prefs;
      final encoded = jsonEncode(
        _items.map((NexisArticle e) => e.toJson()).toList(),
      );
      await prefs.setString(_storageKey, encoded);
    } catch (_) {
      // Non-fatal in headless test environments without platform storage.
    }
  }
}
