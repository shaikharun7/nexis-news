import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { NexisArticle } from '@/types/news';

const STORAGE_KEY = 'nexis_saved_stories_v1';

interface BookmarksContextValue {
  saved: NexisArticle[];
  loading: boolean;
  isSaved: (idOrUrl: string) => boolean;
  toggleSave: (article: NexisArticle) => boolean;
  removeSaved: (id: string) => void;
  clearAll: () => void;
}

const BookmarksContext = createContext<BookmarksContextValue | null>(null);

export function BookmarksProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<NexisArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setSaved(parsed as NexisArticle[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: NexisArticle[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const savedSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of saved) {
      s.add(item.id);
      s.add(item.canonicalUrl);
    }
    return s;
  }, [saved]);

  const isSaved = useCallback(
    (idOrUrl: string) => savedSet.has(idOrUrl),
    [savedSet]
  );

  const toggleSave = useCallback(
    (article: NexisArticle) => {
      const exists = savedSet.has(article.id) || savedSet.has(article.canonicalUrl);
      const next = exists
        ? saved.filter((a) => a.id !== article.id && a.canonicalUrl !== article.canonicalUrl)
        : [article, ...saved].slice(0, 80);
      setSaved(next);
      persist(next);
      return !exists;
    },
    [persist, saved, savedSet]
  );

  const removeSaved = useCallback(
    (id: string) => {
      const next = saved.filter((a) => a.id !== id);
      setSaved(next);
      persist(next);
    },
    [persist, saved]
  );

  const clearAll = useCallback(() => {
    setSaved([]);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({ saved, loading, isSaved, toggleSave, removeSaved, clearAll }),
    [saved, loading, isSaved, toggleSave, removeSaved, clearAll]
  );

  return <BookmarksContext.Provider value={value}>{children}</BookmarksContext.Provider>;
}

export function useBookmarks(): BookmarksContextValue {
  const ctx = useContext(BookmarksContext);
  if (!ctx) {
    throw new Error('useBookmarks must be used inside BookmarksProvider');
  }
  return ctx;
}
