import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapPin } from 'lucide-react-native';

import { LargeTitleHeader } from '@/components/nexis/LargeTitleHeader';
import { StoryCard } from '@/components/nexis/StoryCard';
import { StoryDetailSheet } from '@/components/nexis/StoryDetailSheet';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ChipGroup, type ChipOption } from '@/components/ui/chip-group';
import { GrainGradient } from '@/components/ui/grain';
import { Skeleton } from '@/components/ui/skeleton';
import { AnimatedText } from '@/components/ui/text-animation';
import { TiltCard } from '@/components/ui/tilt-card';
import { toast } from '@/components/ui/toast';
import { alpha, useKit } from '@/lib/kit';
import { fetchKarnatakaFeed } from '@/lib/nexis-api';
import { useTabBarInset, useTabBarScroll } from '@/lib/tab-bar';
import {
  formatRelativeTime,
  isRedundantExcerpt,
  type KarnatakaTopic,
  type NexisArticle,
} from '@/types/news';

const TOPICS: ChipOption[] = [
  { value: 'all', label: 'All Today' },
  { value: 'politics', label: 'Politics' },
  { value: 'cricket', label: 'Cricket & RCB' },
  { value: 'civic', label: 'Civic & Weather' },
  { value: 'business_tech', label: 'Bengaluru Tech' },
];

const KA_AMBER = '#F59E0B';

export default function KarnatakaScreen() {
  const { colors, dark, font } = useKit();
  const ff = font.family ? { fontFamily: font.family } : null;
  const insets = useSafeAreaInsets();
  const onScroll = useTabBarScroll();
  const bottomInset = useTabBarInset(24);

  const [topic, setTopic] = useState<KarnatakaTopic>('all');
  const [articles, setArticles] = useState<NexisArticle[]>([]);
  const [todayCount, setTodayCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedArticle, setSelectedArticle] = useState<NexisArticle | null>(null);

  const loadKarnataka = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetchKarnatakaFeed({ topic, limit: 22 });
        setArticles(res.articles);
        setTodayCount(res.todayCount);
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Unable to reach Karnataka Desk';
        toast.error('Karnataka feed failed', { description: msg });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [topic]
  );

  useEffect(() => {
    loadKarnataka(false);
  }, [loadKarnataka]);

  const lead = articles[0] ?? null;
  const rest = articles.slice(1);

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
            onRefresh={() => loadKarnataka(true)}
            tintColor={KA_AMBER}
          />
        }
      >
        <View style={styles.column}>
          <LargeTitleHeader
            title="Karnataka Live"
            subtitle="Bengaluru, Mysuru, Hubballi, Cricket & state policy dispatches"
            accent={KA_AMBER}
            badgeLabel={`${todayCount} TODAY (24H)`}
            badgeTone="warning"
            onRefresh={() => loadKarnataka(true)}
            refreshing={refreshing}
          />

          <ChipGroup
            options={TOPICS}
            value={[topic]}
            deselectable={false}
            scrollable
            showCheck={false}
            size="sm"
            variant="soft"
            accent={KA_AMBER}
            onValueChange={(next) => {
              if (next[0]) setTopic(next[0] as KarnatakaTopic);
            }}
          />

          {loading ? (
            <View style={{ gap: 12 }}>
              <Skeleton width="100%" height={172} radius="xl" />
              <Skeleton width="100%" height={144} radius="xl" />
            </View>
          ) : null}

          {!loading && lead ? (
            <TiltCard
              maxTilt={5}
              pressScale={0.985}
              glare="soft"
              radius={20}
              shadow
              onPress={() => setSelectedArticle(lead)}
            >
              <View
                style={[
                  styles.leadBox,
                  {
                    backgroundColor: colors.card,
                    borderColor: alpha(KA_AMBER, 0.45),
                  },
                ]}
              >
                <GrainGradient
                  palette={dark ? 'ember' : 'peach'}
                  grain={0.14}
                  seed={3}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      backgroundColor: dark
                        ? 'rgba(11, 8, 5, 0.62)'
                        : 'rgba(255, 251, 245, 0.72)',
                    },
                  ]}
                />
                <View style={styles.leadInner}>
                  <View style={styles.leadTop}>
                    <Badge variant="dot" tone="warning" size="sm" pulse icon={<MapPin size={11} color={KA_AMBER} />}>
                      KARNATAKA LEAD
                    </Badge>
                    <Text style={[styles.leadPublisher, ff, { color: colors.mutedForeground }]}>
                      {lead.sourceName}
                    </Text>
                  </View>

                  <AnimatedText
                    variant="reveal"
                    replayKey={lead.id}
                    color={colors.foreground}
                    textStyle={[styles.leadTitle, ff]}
                  >
                    {lead.title}
                  </AnimatedText>

                  <Text numberOfLines={2} style={[styles.leadExcerpt, ff, { color: colors.mutedForeground }]}>
                    {isRedundantExcerpt(lead.title, lead.cardExcerpt)
                      ? `Top Karnataka dispatch from ${lead.sourceName}. Tap for AI brief & regional timeline.`
                      : lead.cardExcerpt}
                  </Text>

                  <Text style={[styles.leadTime, ff, { color: colors.foreground }]}>
                    {`Published ${formatRelativeTime(lead.publishedAt)} · Collected ${formatRelativeTime(lead.collectedAt)}`}
                  </Text>
                </View>
              </View>
            </TiltCard>
          ) : null}

          {!loading && rest.length > 0 ? (
            <View style={{ gap: 12 }}>
              {rest.map((item) => (
                <StoryCard
                  key={item.id}
                  article={item}
                  accent={KA_AMBER}
                  onPress={setSelectedArticle}
                />
              ))}
            </View>
          ) : null}

          {!loading && articles.length === 0 ? (
            <Card variant="outline" padding={18} gap={6}>
              <Text style={[styles.emptyTitle, ff, { color: colors.foreground }]}>
                No Karnataka stories matched this topic yet
              </Text>
              <Text style={[styles.emptyBody, ff, { color: colors.mutedForeground }]}>
                Tap "All Today" or pull down to trigger the latest Karnataka desk cache.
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
  leadBox: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  leadInner: {
    padding: 16,
    gap: 9,
  },
  leadTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leadPublisher: {
    fontSize: 12,
    fontWeight: '600',
  },
  leadTitle: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  leadExcerpt: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  leadTime: {
    fontSize: 11.5,
    fontWeight: '600',
    opacity: 0.85,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 18,
  },
});
