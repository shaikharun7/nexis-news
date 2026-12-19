import React from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Bookmark, Clock, Database, ExternalLink, Share2 } from 'lucide-react-native';

import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { useBookmarks } from '@/lib/bookmarks';
import { alpha, useKit } from '@/lib/kit';
import { formatRelativeTime, isRedundantExcerpt, type NexisArticle } from '@/types/news';

interface StoryCardProps {
  article: NexisArticle;
  onPress: (article: NexisArticle) => void;
  accent?: string;
}

export function StoryCard({ article, onPress, accent }: StoryCardProps) {
  const { colors, dark, font } = useKit();
  const { isSaved, toggleSave } = useBookmarks();
  const saved = isSaved(article.id) || isSaved(article.canonicalUrl);
  const ff = font.family ? { fontFamily: font.family } : null;

  const isGlobal = article.scope === 'global_india_impact';
  const cardAccent = accent ?? (isGlobal ? colors.warning : colors.accent);

  const handleToggleSave = () => {
    const nowSaved = toggleSave(article);
    if (nowSaved) {
      toast.success('Saved for offline brief', {
        description: article.sourceName,
      });
    } else {
      toast.info('Removed from saved briefs');
    }
  };

  const handleShare = () => {
    Share.share({
      title: article.title,
      message: `${article.title} — ${article.sourceName}\n${article.canonicalUrl}`,
      url: article.canonicalUrl,
    }).catch(() => {});
  };

  return (
    <Card
      variant="elevated"
      highlight="spotlight"
      accent={cardAccent}
      padding={16}
      gap={10}
      onPress={() => onPress(article)}
      accessibilityLabel={`${article.title} from ${article.sourceName}`}
    >
      <View style={styles.topRow}>
        <View style={styles.publisherWrap}>
          <Avatar name={article.sourceName} size="xs" fallback="soft" />
          <View style={styles.publisherText}>
            <Text numberOfLines={1} style={[styles.publisherName, ff, { color: colors.foreground }]}>
              {article.sourceName}
            </Text>
            <Text numberOfLines={1} style={[styles.domain, ff, { color: colors.mutedForeground }]}>
              {article.publisherDomain}
            </Text>
          </View>
        </View>

        <View style={styles.badges}>
          {article.matchScore != null ? (
            <Badge variant="solid" tone="success" size="sm">
              {`${article.matchScore}% Match`}
            </Badge>
          ) : (
            <Badge variant="soft" tone={isGlobal ? 'warning' : 'accent'} size="sm">
              {isGlobal ? 'Global Impact' : 'India Focus'}
            </Badge>
          )}
        </View>
      </View>

      <Text numberOfLines={3} style={[styles.headline, ff, { color: colors.cardForeground }]}>
        {article.title}
      </Text>

      <Text numberOfLines={3} style={[styles.excerpt, ff, { color: colors.mutedForeground }]}>
        {isRedundantExcerpt(article.title, article.cardExcerpt)
          ? `Verified dispatch from ${article.sourceName}. Tap for AI brief, background context & primary source link.`
          : article.cardExcerpt}
      </Text>

      <View
        style={[
          styles.timestampBox,
          {
            backgroundColor: alpha(colors.muted, dark ? 0.65 : 0.75),
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.tsItem}>
          <Clock size={12} color={cardAccent} />
          <Text style={[styles.tsText, ff, { color: colors.mutedForeground }]}>
            {`Published ${formatRelativeTime(article.publishedAt)}`}
          </Text>
        </View>
        <View style={[styles.tsDivider, { backgroundColor: colors.border }]} />
        <View style={styles.tsItem}>
          <Database size={12} color={colors.success} />
          <Text style={[styles.tsText, ff, { color: colors.mutedForeground }]}>
            {`Collected ${formatRelativeTime(article.collectedAt)}`}
          </Text>
        </View>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.footerLeft}>
          <Badge variant="outline" tone="neutral" size="sm">
            {article.category}
          </Badge>
          <Badge variant="soft" tone={article.impactScore >= 80 ? 'success' : 'accent'} size="sm">
            {`Impact ${article.impactScore}`}
          </Badge>
        </View>

        <View style={styles.footerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove bookmark' : 'Bookmark brief'}
            onPress={handleToggleSave}
            hitSlop={8}
            style={[
              styles.smallBtn,
              {
                backgroundColor: saved
                  ? alpha(colors.accent, dark ? 0.24 : 0.14)
                  : alpha(colors.muted, 0.8),
              },
            ]}
          >
            <Bookmark
              size={14}
              color={saved ? colors.accent : colors.mutedForeground}
              fill={saved ? colors.accent : 'transparent'}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Share story"
            onPress={handleShare}
            hitSlop={8}
            style={[styles.smallBtn, { backgroundColor: alpha(colors.muted, 0.8) }]}
          >
            <Share2 size={14} color={colors.mutedForeground} />
          </Pressable>

          <View style={styles.openHint}>
            <ExternalLink size={13} color={cardAccent} />
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  publisherWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  publisherText: {
    flex: 1,
    minWidth: 0,
  },
  publisherName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  domain: {
    fontSize: 11,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headline: {
    fontSize: 16.5,
    lineHeight: 22.5,
    fontWeight: '700',
    letterSpacing: -0.25,
  },
  excerpt: {
    fontSize: 13.5,
    lineHeight: 19.5,
  },
  timestampBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 8,
  },
  tsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  tsDivider: {
    width: StyleSheet.hairlineWidth,
    height: 12,
  },
  tsText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openHint: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
