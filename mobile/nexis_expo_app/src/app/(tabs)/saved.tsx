import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BookmarkCheck, Trash2 } from 'lucide-react-native';

import { LargeTitleHeader } from '@/components/nexis/LargeTitleHeader';
import { StoryCard } from '@/components/nexis/StoryCard';
import { StoryDetailSheet } from '@/components/nexis/StoryDetailSheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { useBookmarks } from '@/lib/bookmarks';
import { useKit } from '@/lib/kit';
import { useTabBarInset, useTabBarScroll } from '@/lib/tab-bar';
import type { NexisArticle } from '@/types/news';

const SAVED_INDIGO = '#6366F1';

export default function SavedScreen() {
  const { colors, font } = useKit();
  const ff = font.family ? { fontFamily: font.family } : null;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const onScroll = useTabBarScroll();
  const bottomInset = useTabBarInset(24);

  const { saved, clearAll } = useBookmarks();
  const [selectedArticle, setSelectedArticle] = useState<NexisArticle | null>(null);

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
      >
        <View style={styles.column}>
          <LargeTitleHeader
            title="Saved Briefs"
            subtitle="Offline bookmarked excerpts with canonical publisher links"
            accent={SAVED_INDIGO}
            badgeLabel={`${saved.length} SAVED OFFLINE`}
            badgeTone="accent"
            pulse={false}
          />

          {saved.length > 0 ? (
            <View style={styles.toolbarRow}>
              <Text style={[styles.countText, ff, { color: colors.mutedForeground }]}>
                Stored locally as permitted metadata & short excerpts only
              </Text>
              <Button
                variant="outline"
                size="sm"
                pill
                left={<Trash2 size={14} color={colors.danger} />}
                onPress={() => {
                  clearAll();
                  toast.info('Cleared all saved briefs');
                }}
              >
                Clear All
              </Button>
            </View>
          ) : null}

          {saved.length === 0 ? (
            <Card variant="elevated" padding={22} gap={12}>
              <View style={styles.emptyIconRow}>
                <BookmarkCheck size={28} color={SAVED_INDIGO} />
              </View>
              <Text style={[styles.emptyTitle, ff, { color: colors.foreground }]}>
                No saved intelligence briefs yet
              </Text>
              <Text style={[styles.emptyBody, ff, { color: colors.mutedForeground }]}>
                Tap the bookmark icon on any story in Feed, Karnataka, or Search to save its permitted excerpt, AI takeaways, and canonical publisher URL for offline reading.
              </Text>
              <Button
                variant="accent"
                color={SAVED_INDIGO}
                pill
                size="md"
                onPress={() => router.replace('/')}
              >
                Browse Live Feed
              </Button>
            </Card>
          ) : (
            <View style={{ gap: 12 }}>
              {saved.map((article) => (
                <StoryCard
                  key={article.id}
                  article={article}
                  accent={SAVED_INDIGO}
                  onPress={setSelectedArticle}
                />
              ))}
            </View>
          )}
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
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  countText: {
    fontSize: 12,
    flex: 1,
  },
  emptyIconRow: {
    alignItems: 'flex-start',
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
});
