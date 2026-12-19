import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { Sparkles } from 'lucide-react-native';

import { LargeTitleHeader } from '@/components/nexis/LargeTitleHeader';
import { StoryCard } from '@/components/nexis/StoryCard';
import { StoryDetailSheet } from '@/components/nexis/StoryDetailSheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip-group';
import { SearchBar, type SearchSuggestion } from '@/components/ui/search-bar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { useKit } from '@/lib/kit';
import { searchStories } from '@/lib/nexis-api';
import { useTabBarInset, useTabBarScroll } from '@/lib/tab-bar';
import type { NewsScope, NexisArticle } from '@/types/news';

const TRENDING_QUERIES = [
  'RBI monetary policy',
  'India US tariffs',
  'Bengaluru infrastructure',
  'Semiconductors India',
  'ISRO launch',
  'Karnataka monsoon',
];

const SUGGESTIONS: SearchSuggestion[] = [
  { key: 'rbi', label: 'RBI monetary policy', hint: 'Economy', icon: 'trending' },
  { key: 'tariff', label: 'India US tariffs', hint: 'Global Impact', icon: 'trending' },
  { key: 'blr', label: 'Bengaluru metro traffic', hint: 'Karnataka', icon: 'recent' },
  { key: 'semi', label: 'Semiconductors India', hint: 'Tech', icon: 'search' },
];

const SEARCH_GREEN = '#10B981';

export default function SearchScreen() {
  const { colors, font } = useKit();
  const ff = font.family ? { fontFamily: font.family } : null;
  const insets = useSafeAreaInsets();
  const onScroll = useTabBarScroll();
  const bottomInset = useTabBarInset(24);
  const params = useLocalSearchParams<{ q?: string }>();

  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<NewsScope>('all');
  const [results, setResults] = useState<NexisArticle[]>([]);
  const [mode, setMode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<NexisArticle | null>(null);

  const runSearch = useCallback(
    async (text: string, overrideScope?: NewsScope) => {
      const cleaned = text.trim();
      if (!cleaned) {
        toast.info('Enter a topic or keyword to search');
        return;
      }
      setQuery(cleaned);
      setLoading(true);
      setHasSearched(true);
      try {
        const res = await searchStories({
          query: cleaned,
          scope: overrideScope ?? scope,
          limit: 20,
        });
        setResults(res.results);
        setMode(res.mode);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Search failed';
        toast.error('Semantic search failed', { description: msg });
      } finally {
        setLoading(false);
      }
    },
    [scope]
  );

  useEffect(() => {
    const incoming = typeof params.q === 'string' ? params.q.trim() : '';
    if (incoming) {
      runSearch(incoming);
    }
  }, [params.q, runSearch]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 14, paddingBottom: bottomInset },
        ]}
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={16}
        onScroll={onScroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.column}>
          <LargeTitleHeader
            title="Intelligence Search"
            subtitle="Hybrid Supabase pgvector + live Google News, NewsData, GNews & Apify"
            accent={SEARCH_GREEN}
            badgeLabel="HYBRID VECTOR"
            badgeTone="success"
            pulse={loading}
          />

          <SearchBar
            variant="filled"
            size="lg"
            accent={SEARCH_GREEN}
            loading={loading}
            value={query}
            placeholder="Search policy, Karnataka, economy, tech…"
            returnKeyType="search"
            suggestions={SUGGESTIONS}
            onChangeText={setQuery}
            onSubmitEditing={() => runSearch(query)}
            onClear={() => {
              setQuery('');
              setResults([]);
              setHasSearched(false);
              setMode(null);
            }}
            onSelectSuggestion={(item) => runSearch(item.label)}
          />

          <View style={styles.controlsRow}>
            <View style={{ flex: 1 }}>
              <SegmentedControl
                options={[
                  { value: 'all', label: 'All' },
                  { value: 'india', label: 'India' },
                  { value: 'global_india_impact', label: 'Global' },
                ]}
                value={scope}
                size="sm"
                accent={SEARCH_GREEN}
                onValueChange={(next) => {
                  const s = next as NewsScope;
                  setScope(s);
                  if (query.trim()) runSearch(query, s);
                }}
              />
            </View>
            <Button
              variant="accent"
              color={SEARCH_GREEN}
              size="sm"
              pill
              loading={loading}
              onPress={() => runSearch(query)}
            >
              Search
            </Button>
          </View>

          <View style={{ gap: 8 }}>
            <View style={styles.kickerRow}>
              <Sparkles size={14} color={SEARCH_GREEN} />
              <Text style={[styles.kicker, ff, { color: colors.mutedForeground }]}>
                TRENDING QUERIES
              </Text>
            </View>
            <ChipGroup
              options={TRENDING_QUERIES}
              value={TRENDING_QUERIES.includes(query) ? [query] : []}
              scrollable
              showCheck={false}
              size="sm"
              variant="soft"
              accent={SEARCH_GREEN}
              onValueChange={(vals) => {
                if (vals[0]) runSearch(vals[0]);
              }}
            />
          </View>

          {loading ? (
            <View style={{ gap: 12 }}>
              <Skeleton width="100%" height={148} radius="xl" />
              <Skeleton width="100%" height={148} radius="xl" />
            </View>
          ) : null}

          {!loading && hasSearched ? (
            <View style={{ gap: 12 }}>
              <View style={styles.resultMeta}>
                <Text style={[styles.resultTitle, ff, { color: colors.foreground }]}>
                  {`${results.length} matches for “${query}”`}
                </Text>
                {mode ? (
                  <Badge variant="soft" tone="success" size="sm">
                    {mode}
                  </Badge>
                ) : null}
              </View>

              {results.length > 0 ? (
                results.map((item) => (
                  <StoryCard
                    key={item.id}
                    article={item}
                    accent={SEARCH_GREEN}
                    onPress={setSelectedArticle}
                  />
                ))
              ) : (
                <Card variant="outline" padding={18} gap={6}>
                  <Text style={[styles.emptyTitle, ff, { color: colors.foreground }]}>
                    No direct matches found
                  </Text>
                  <Text style={[styles.emptyBody, ff, { color: colors.mutedForeground }]}>
                    Try a shorter keyword or tap one of the trending queries above.
                  </Text>
                </Card>
              )}
            </View>
          ) : null}

          {!loading && !hasSearched ? (
            <Card variant="outline" padding={18} gap={8}>
              <Text style={[styles.emptyTitle, ff, { color: colors.foreground }]}>
                Natural language & multi-provider retrieval
              </Text>
              <Text style={[styles.emptyBody, ff, { color: colors.mutedForeground }]}>
                Nexis searches semantic embeddings stored in Supabase pgvector alongside live Google News, NewsData, GNews, and Apify feeds directly on the Cloudflare Edge worker.
              </Text>
            </Card>
          ) : null}
        </View>
      </ScrollView>

      <StoryDetailSheet
        article={selectedArticle}
        onClose={() => setSelectedArticle(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16 },
  column: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: 14,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  resultMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resultTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    flex: 1,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 19,
  },
});
