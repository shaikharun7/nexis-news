import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Flame, Layers3 } from 'lucide-react-native';

import { LargeTitleHeader } from '@/components/nexis/LargeTitleHeader';
import { StoryCard } from '@/components/nexis/StoryCard';
import { StoryDetailSheet } from '@/components/nexis/StoryDetailSheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChipGroup } from '@/components/ui/chip-group';
import { GrainGradient } from '@/components/ui/grain';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { AnimatedText } from '@/components/ui/text-animation';
import { TiltCard } from '@/components/ui/tilt-card';
import { toast } from '@/components/ui/toast';
import { alpha, useKit } from '@/lib/kit';
import { fetchClusters, fetchFeed } from '@/lib/nexis-api';
import { useTabBarInset, useTabBarScroll } from '@/lib/tab-bar';
import {
  extractClusterSearchQuery,
  formatRelativeTime,
  isRedundantExcerpt,
  type NewsCategory,
  type NewsScope,
  type NexisArticle,
  type NexisCluster,
} from '@/types/news';

const CATEGORIES: NewsCategory[] = [
  'All',
  'Policy',
  'Tech & AI',
  'Economy',
  'Markets',
  'Geopolitics',
  'Society',
  'Defense',
];

const SCOPE_OPTIONS = [
  { value: 'all', label: 'All Intel' },
  { value: 'india', label: 'India First' },
  { value: 'global_india_impact', label: 'Global Impact' },
];

export default function FeedScreen() {
  const { colors, dark, font } = useKit();
  const ff = font.family ? { fontFamily: font.family } : null;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const onScroll = useTabBarScroll();
  const bottomInset = useTabBarInset(24);

  const [scope, setScope] = useState<NewsScope>('all');
  const [category, setCategory] = useState<NewsCategory>('All');
  const [articles, setArticles] = useState<NexisArticle[]>([]);
  const [clusters, setClusters] = useState<NexisCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<NexisArticle | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [feedRes, clusterRes] = await Promise.all([
          fetchFeed({ scope, category, limit: 24 }),
          fetchClusters(5).catch(() => []),
        ]);
        setArticles(feedRes.articles);
        setClusters(clusterRes);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Unable to reach Nexis Edge';
        setError(msg);
        if (isRefresh) toast.error('Refresh failed', { description: msg });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [scope, category]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const hero = articles[0] ?? null;
  const restArticles = articles.slice(1);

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
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={colors.accent}
          />
        }
      >
        <View style={styles.column}>
          <LargeTitleHeader
            title="Nexis News"
            subtitle="India-first live intelligence & global impact briefings"
            badgeLabel="EDGE 24/7"
            onRefresh={() => loadData(true)}
            refreshing={refreshing}
          />

          <SegmentedControl
            options={SCOPE_OPTIONS}
            value={scope}
            onValueChange={(val) => setScope(val as NewsScope)}
            variant="pill"
            size="md"
          />

          <ChipGroup
            options={CATEGORIES}
            value={[category]}
            deselectable={false}
            scrollable
            showCheck={false}
            size="sm"
            variant="soft"
            onValueChange={(next) => {
              if (next[0]) setCategory(next[0] as NewsCategory);
            }}
          />

          {error && articles.length === 0 ? (
            <Card variant="outline" padding={18} gap={10}>
              <Text style={[styles.errTitle, ff, { color: colors.danger }]}>
                Edge connection interrupted
              </Text>
              <Text style={[styles.errBody, ff, { color: colors.mutedForeground }]}>
                {error}
              </Text>
              <Button variant="primary" pill size="sm" onPress={() => loadData(false)}>
                Retry Edge Feed
              </Button>
            </Card>
          ) : null}

          {loading ? (
            <View style={{ gap: 12 }}>
              <Skeleton width="100%" height={186} radius="xl" />
              <Skeleton width="100%" height={148} radius="xl" />
              <Skeleton width="100%" height={148} radius="xl" />
            </View>
          ) : null}

          {!loading && hero ? (
            <TiltCard
              maxTilt={6}
              pressScale={0.985}
              glare="soft"
              radius={22}
              shadow
              onPress={() => setSelectedArticle(hero)}
            >
              <View style={[styles.heroCard, { borderColor: alpha(colors.accent, 0.35) }]}>
                <GrainGradient
                  palette={dark ? 'ocean' : 'mint'}
                  grain={0.18}
                  seed={7}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: dark
                        ? 'rgba(5, 8, 15, 0.56)'
                        : 'rgba(255, 255, 255, 0.72)',
                    },
                  ]}
                />
                <View style={styles.heroBody}>
                  <View style={styles.heroTop}>
                    <Badge variant="dot" tone="warning" size="sm" pulse icon={<Flame size={11} color="#F59E0B" />}>
                      LEAD INTELLIGENCE BRIEF
                    </Badge>
                    <Badge variant="solid" tone="accent" size="sm">
                      {`Impact ${hero.impactScore}`}
                    </Badge>
                  </View>

                  <AnimatedText
                    variant="reveal"
                    replayKey={hero.id}
                    color={colors.foreground}
                    textStyle={[styles.heroHeadline, ff]}
                  >
                    {hero.title}
                  </AnimatedText>

                  <Text numberOfLines={2} style={[styles.heroExcerpt, ff, { color: colors.mutedForeground }]}>
                    {isRedundantExcerpt(hero.title, hero.cardExcerpt)
                      ? `Lead dispatch from ${hero.sourceName}. Tap for AI brief, past timeline & source link.`
                      : hero.cardExcerpt}
                  </Text>

                  <Text style={[styles.heroMeta, ff, { color: colors.foreground }]}>
                    {`${hero.sourceName} · Published ${formatRelativeTime(hero.publishedAt)} · Collected ${formatRelativeTime(hero.collectedAt)}`}
                  </Text>
                </View>
              </View>
            </TiltCard>
          ) : null}

          {!loading && clusters.length > 0 ? (
            <View style={{ gap: 8 }}>
              <View style={styles.sectionHeader}>
                <Layers3 size={15} color={colors.accent} />
                <Text style={[styles.sectionTitle, ff, { color: colors.foreground }]}>
                  Developing Story Clusters
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingRight: 8 }}
              >
                {clusters.map((cluster) => (
                  <Card
                    key={cluster.id}
                    variant="outline"
                    highlight="spotlight"
                    padding={12}
                    gap={6}
                    onPress={() =>
                      router.push({
                        pathname: '/search',
                        params: { q: extractClusterSearchQuery(cluster) },
                      })
                    }
                    style={styles.clusterCard}
                  >
                    <View style={styles.clusterTop}>
                      <Badge variant="soft" tone="accent" size="sm">
                        {cluster.category}
                      </Badge>
                      <Text style={[styles.clusterCount, ff, { color: colors.mutedForeground }]}>
                        {`${cluster.articleCount} ${cluster.articleCount === 1 ? 'source' : 'sources'}`}
                      </Text>
                    </View>
                    <Text numberOfLines={2} style={[styles.clusterTitle, ff, { color: colors.foreground }]}>
                      {cluster.clusterTitle}
                    </Text>
                    <Text numberOfLines={2} style={[styles.clusterDesc, ff, { color: colors.mutedForeground }]}>
                      {cluster.impactReason || cluster.summaryText}
                    </Text>
                  </Card>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {!loading && restArticles.length > 0 ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.sectionTitle, ff, { color: colors.foreground }]}>
                {`Latest Verified Dispatches (${articles.length})`}
              </Text>
              {restArticles.map((article) => (
                <StoryCard
                  key={article.id}
                  article={article}
                  onPress={setSelectedArticle}
                />
              ))}
            </View>
          ) : null}

          {!loading && articles.length === 0 && !error ? (
            <Card variant="outline" padding={20} gap={8}>
              <Text style={[styles.errTitle, ff, { color: colors.foreground }]}>
                No stories in this filter yet
              </Text>
              <Text style={[styles.errBody, ff, { color: colors.mutedForeground }]}>
                Switch category back to All or pull down to refresh the live Cloudflare Worker cache.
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
  content: {
    paddingHorizontal: 16,
  },
  column: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: 14,
  },
  heroCard: {
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    minHeight: 178,
  },
  heroBody: {
    padding: 18,
    gap: 10,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroHeadline: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  heroExcerpt: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  heroMeta: {
    fontSize: 11.5,
    fontWeight: '600',
    opacity: 0.86,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  clusterCard: {
    width: 242,
  },
  clusterTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clusterCount: {
    fontSize: 11,
    fontWeight: '600',
  },
  clusterTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 18,
  },
  clusterDesc: {
    fontSize: 12,
    lineHeight: 16.5,
  },
  errTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  errBody: {
    fontSize: 13,
    lineHeight: 18.5,
  },
});
