import React, { useEffect, useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import {
  BookOpen,
  Bookmark,
  Clock,
  Database,
  ExternalLink,
  History,
  Share2,
  Sparkles,
} from 'lucide-react-native';

import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { AnimatedText } from '@/components/ui/text-animation';
import { Timeline, type TimelineItem } from '@/components/ui/timeline';
import { toast } from '@/components/ui/toast';
import { useBookmarks } from '@/lib/bookmarks';
import { alpha, useKit } from '@/lib/kit';
import { fetchStoryPastContext } from '@/lib/nexis-api';
import {
  DETAIL_EXCERPT_MAX,
  clampExcerpt,
  formatFullTimestamp,
  formatRelativeTime,
  type NexisArticle,
  type StoryPastContext,
} from '@/types/news';

interface StoryDetailSheetProps {
  article: NexisArticle | null;
  onClose: () => void;
}

type DetailTab = 'all' | 'past' | 'ai';

export function StoryDetailSheet({ article, onClose }: StoryDetailSheetProps) {
  const { colors, dark, font } = useKit();
  const { isSaved, toggleSave } = useBookmarks();
  const ff = font.family ? { fontFamily: font.family } : null;

  const [activeTab, setActiveTab] = useState<DetailTab>('all');
  const [context, setContext] = useState<StoryPastContext | null>(null);
  const [loadingContext, setLoadingContext] = useState(false);

  useEffect(() => {
    setActiveTab('all');
    if (!article) {
      setContext(null);
      return;
    }
    let alive = true;
    setLoadingContext(true);
    fetchStoryPastContext(article)
      .then((ctx) => {
        if (alive) setContext(ctx);
      })
      .catch(() => {
        if (alive) setContext(null);
      })
      .finally(() => {
        if (alive) setLoadingContext(false);
      });
    return () => {
      alive = false;
    };
  }, [article]);

  if (!article) {
    return <BottomSheet open={false} onClose={onClose} />;
  }

  const saved = isSaved(article.id) || isSaved(article.canonicalUrl);
  const isGlobal = article.scope === 'global_india_impact';
  const targetUrl = context?.resolvedSourceUrl || article.canonicalUrl;

  const timelineItems: TimelineItem[] =
    context?.timeline && context.timeline.length > 0
      ? context.timeline.slice(0, 6).map((item, idx) => ({
          key: `${idx}-${item.url}`,
          title: item.title,
          description: item.detail && item.detail !== item.title ? item.detail : item.publisher,
          time: `${item.isCurrent ? 'CURRENT REPORT' : 'PAST REPORT'} · ${formatRelativeTime(item.timestamp)} · ${item.publisher}`,
          status: item.isCurrent ? 'current' : 'done',
          links: item.url
            ? [
                {
                  label: `Read on ${item.publisher}`,
                  onPress: () => {
                    Linking.openURL(item.url).catch(() => {
                      toast.error('Could not open publisher link');
                    });
                  },
                },
              ]
            : undefined,
        }))
      : [
          {
            key: `current-${article.id}`,
            title: article.title,
            description: article.detailExcerpt,
            time: `CURRENT REPORT · ${formatRelativeTime(article.publishedAt)} · ${article.sourceName}`,
            status: 'current',
            links: [
              {
                label: `Read on ${article.sourceName}`,
                onPress: () => {
                  Linking.openURL(targetUrl).catch(() => {
                    toast.error('Could not open publisher link');
                  });
                },
              },
            ],
          },
        ];

  const pastMatchesCount = context?.matchedCount ?? 0;

  const takeaways =
    context?.sourceHighlights && context.sourceHighlights.length > 0
      ? context.sourceHighlights
      : article.keyTakeaways;

  const safeSnippet = clampExcerpt(
    context?.sourceSummary || article.detailExcerpt,
    DETAIL_EXCERPT_MAX
  );

  const handleOpenCanonical = () => {
    Linking.openURL(targetUrl).catch(() => {
      toast.error('Could not open source URL');
    });
  };

  const handleShare = () => {
    Share.share({
      title: article.title,
      message: `${article.title} (${article.sourceName})\n${targetUrl}`,
      url: targetUrl,
    }).catch(() => {});
  };

  const handleBookmark = () => {
    const added = toggleSave(article);
    toast[added ? 'success' : 'info'](
      added ? 'Saved offline brief' : 'Removed from saved'
    );
  };

  const showPastSection = activeTab === 'all' || activeTab === 'past';
  const showAiSection = activeTab === 'all' || activeTab === 'ai';

  return (
    <BottomSheet
      open
      onClose={onClose}
      snapPoints={['92%']}
      initialSnap={0}
      scrollable
      dragFromContent
      title={article.sourceName}
      subtitle={`${article.publisherDomain} · ${article.category}`}
      footer={
        <View style={styles.footerBar}>
          <Button
            variant={saved ? 'soft' : 'outline'}
            size="md"
            pill
            onPress={handleBookmark}
            left={
              <Bookmark
                size={16}
                color={saved ? colors.accent : colors.foreground}
                fill={saved ? colors.accent : 'transparent'}
              />
            }
            accessibilityLabel={saved ? 'Remove bookmark' : 'Bookmark brief'}
          >
            {saved ? 'Saved' : 'Save'}
          </Button>
          <Button
            variant="outline"
            size="md"
            pill
            onPress={handleShare}
            left={<Share2 size={16} color={colors.foreground} />}
            accessibilityLabel="Share canonical link"
          >
            Share
          </Button>
          <Button
            variant="gradient"
            size="md"
            pill
            style={styles.canonicalBtn}
            onPress={handleOpenCanonical}
            right={<ExternalLink size={15} color="#FFFFFF" />}
          >
            {`Open on ${article.sourceName.slice(0, 18)}`}
          </Button>
        </View>
      }
    >
      <View style={styles.sheetBody}>
        <View style={styles.badgeRow}>
          <Badge variant="soft" tone={isGlobal ? 'warning' : 'accent'} size="sm">
            {isGlobal ? 'Global Impact on India' : 'India First'}
          </Badge>
          <Badge variant="soft" tone={article.impactScore >= 80 ? 'success' : 'accent'} size="sm">
            {`Impact ${article.impactScore}/100`}
          </Badge>
          <Badge
            variant="soft"
            tone={pastMatchesCount > 0 ? 'success' : 'neutral'}
            size="sm"
          >
            {loadingContext
              ? 'Loading Past Data…'
              : `${pastMatchesCount} Earlier Reports`}
          </Badge>
        </View>

        <Text style={[styles.headline, ff, { color: colors.foreground }]}>
          {article.title}
        </Text>

        {/* Compact Dual Timestamps Bar */}
        <View
          style={[
            styles.compactMetaBar,
            {
              backgroundColor: alpha(colors.muted, dark ? 0.65 : 0.8),
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.metaChip}>
            <Clock size={12} color={colors.accent} />
            <Text style={[styles.metaChipText, ff, { color: colors.mutedForeground }]}>
              {`Published: `}
              <Text style={{ color: colors.foreground, fontWeight: '700' }}>
                {formatFullTimestamp(article.publishedAt)}
              </Text>
            </Text>
          </View>
          <View style={styles.metaChip}>
            <Database size={12} color={colors.success} />
            <Text style={[styles.metaChipText, ff, { color: colors.mutedForeground }]}>
              {`Collected: `}
              <Text style={{ color: colors.foreground, fontWeight: '700' }}>
                {formatFullTimestamp(article.collectedAt)}
              </Text>
            </Text>
          </View>
        </View>

        {/* Section Filter Tabs inside Detail Sheet */}
        <SegmentedControl
          options={[
            { value: 'all', label: 'Overview' },
            { value: 'past', label: `Past & Timeline (${timelineItems.length})` },
            { value: 'ai', label: 'AI & Excerpt' },
          ]}
          value={activeTab}
          size="sm"
          onValueChange={(next) => setActiveTab(next as DetailTab)}
        />

        {/* Past Data & Chronological Story Timeline — surfaced high above fold */}
        {showPastSection ? (
          <Card
            variant="elevated"
            highlight="border"
            accent={colors.warning}
            padding={14}
            gap={10}
          >
            <View style={styles.cardHeaderRow}>
              <View style={styles.aiHeader}>
                <History size={16} color={colors.warning} />
                <Text style={[styles.sectionKicker, ff, { color: colors.warning }]}>
                  PAST DATA & STORY TIMELINE
                </Text>
              </View>
              <Badge variant="soft" tone={pastMatchesCount > 0 ? 'success' : 'warning'} size="sm">
                {loadingContext ? 'Fetching' : `${timelineItems.length} Timeline`}
              </Badge>
            </View>

            {loadingContext ? (
              <View style={{ gap: 8 }}>
                <Skeleton width="92%" height={14} radius="md" />
                <Skeleton width="76%" height={14} radius="md" />
                <Skeleton width="100%" height={78} radius="lg" />
              </View>
            ) : (
              <>
                <Text style={[styles.contextSummary, ff, { color: colors.foreground }]}>
                  {context?.backgroundSummary ??
                    'Checking past developments and reference entries for this story.'}
                </Text>

                {context?.entityContext ? (
                  <Pressable
                    onPress={() => {
                      Linking.openURL(context.entityContext!.url).catch(() => {});
                    }}
                    style={[
                      styles.entityCard,
                      {
                        backgroundColor: alpha(colors.muted, dark ? 0.72 : 0.86),
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.entityTitleRow}>
                      <BookOpen size={13} color={colors.accent} />
                      <Text style={[styles.entityTitle, ff, { color: colors.foreground }]}>
                        {context.entityContext.title}
                        {context.entityContext.description
                          ? ` — ${context.entityContext.description}`
                          : ''}
                      </Text>
                    </View>
                    <Text
                      numberOfLines={4}
                      style={[styles.entityExtract, ff, { color: colors.mutedForeground }]}
                    >
                      {context.entityContext.extract}
                    </Text>
                  </Pressable>
                ) : null}

                <Timeline
                  items={timelineItems}
                  variant="default"
                  accent={colors.accent}
                  animated={false}
                />
              </>
            )}
          </Card>
        ) : null}

        {/* AI Takeaways & Permitted Excerpt */}
        {showAiSection ? (
          <>
            <Card
              variant="elevated"
              highlight="border"
              accent={colors.accent}
              padding={14}
              gap={10}
            >
              <View style={styles.aiHeader}>
                <Sparkles size={15} color={colors.accent} />
                <AnimatedText
                  variant="reveal"
                  replayKey={article.id}
                  delay={40}
                  color={colors.accent}
                  textStyle={[styles.sectionKicker, ff]}
                >
                  AI KEY TAKEAWAYS & INDIA IMPACT
                </AnimatedText>
              </View>

              <Text style={[styles.impactReason, ff, { color: colors.foreground }]}>
                {article.aiSummary || article.impactReason}
              </Text>

              <View style={styles.bulletList}>
                {takeaways.map((point, i) => (
                  <View key={i} style={styles.bulletRow}>
                    <View style={[styles.bulletDot, { backgroundColor: colors.accent }]} />
                    <Text style={[styles.bulletText, ff, { color: colors.cardForeground }]}>
                      {point}
                    </Text>
                  </View>
                ))}
              </View>

              <View
                style={[
                  styles.disclaimerBox,
                  { backgroundColor: alpha(colors.accent, dark ? 0.1 : 0.08) },
                ]}
              >
                <Text style={[styles.disclaimerText, ff, { color: colors.mutedForeground }]}>
                  AI-assisted summary synthesized strictly from publisher metadata and permitted excerpts. Uncertain policy or market outcomes are analytical observations, never confirmed fact.
                </Text>
              </View>
            </Card>

            <Card variant="outline" padding={14} gap={6}>
              <Text style={[styles.sectionKicker, ff, { color: colors.mutedForeground }]}>
                PERMITTED PUBLISHER EXCERPT
              </Text>
              <Text style={[styles.excerptText, ff, { color: colors.foreground }]}>
                {safeSnippet}
              </Text>
            </Card>
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetBody: {
    gap: 12,
    paddingBottom: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  headline: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26.5,
    letterSpacing: -0.4,
  },
  compactMetaBar: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 8,
    gap: 4,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaChipText: {
    fontSize: 11.5,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  excerptText: {
    fontSize: 14,
    lineHeight: 21,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  impactReason: {
    fontSize: 14,
    lineHeight: 20.5,
    fontWeight: '500',
  },
  bulletList: {
    gap: 7,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  disclaimerBox: {
    borderRadius: 10,
    padding: 10,
    marginTop: 2,
  },
  disclaimerText: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  contextSummary: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  entityCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 10,
    gap: 5,
  },
  entityTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  entityTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },
  entityExtract: {
    fontSize: 12,
    lineHeight: 17.5,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  canonicalBtn: {
    flex: 1,
  },
});
