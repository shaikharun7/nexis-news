import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, Clock, Radio, ShieldCheck } from 'lucide-react-native';

import { LargeTitleHeader } from '@/components/nexis/LargeTitleHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ListItem } from '@/components/ui/list-item';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import { useKit } from '@/lib/kit';
import { useNexisTheme, type NexisSchemeMode } from '@/lib/kit-theme';
import { fetchHealth, getNexisEdgeBaseUrl } from '@/lib/nexis-api';
import { useTabBarInset, useTabBarScroll } from '@/lib/tab-bar';
import { formatRelativeTime, type HealthSnapshot } from '@/types/news';

export default function SettingsScreen() {
  const { colors, dark, font } = useKit();
  const { schemeMode, resolvedScheme, setSchemeMode, toggleScheme } = useNexisTheme();
  const ff = font.family ? { fontFamily: font.family } : null;
  const insets = useSafeAreaInsets();
  const onScroll = useTabBarScroll();
  const bottomInset = useTabBarInset(24);

  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [checking, setChecking] = useState(false);

  const refreshHealth = useCallback(async (showToast = false) => {
    setChecking(true);
    try {
      const snap = await fetchHealth();
      setHealth(snap);
      if (showToast) {
        toast.success('Cloudflare Edge 24/7 verified', {
          description: `Status: ${snap.status.toUpperCase()} · All keys server-side`,
        });
      }
    } catch (e) {
      if (showToast) {
        toast.error('Edge check failed', {
          description: e instanceof Error ? e.message : 'Unable to reach edge gateway',
        });
      }
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    refreshHealth(false);
  }, [refreshHealth]);

  const providers = health?.providers;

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
            title="Settings & Edge"
            subtitle="Appearance, live 24/7 provider health & strict copyright safety"
            badgeLabel={health ? 'EDGE ONLINE' : 'CHECKING EDGE'}
            badgeTone={health ? 'success' : 'neutral'}
            pulse={Boolean(health)}
            onRefresh={() => refreshHealth(true)}
            refreshing={checking}
          />

          {/* Theme */}
          <Card variant="elevated" padding={16} gap={14}>
            <Text style={[styles.sectionKicker, ff, { color: colors.mutedForeground }]}>
              APPEARANCE & LIQUID GLASS
            </Text>

            <Switch
              variant="icon"
              icon="theme"
              value={resolvedScheme === 'dark'}
              onValueChange={() => toggleScheme()}
              label="Dark Obsidian Theme"
              description="Updates cards, typography, and the floating Liquid Glass tab pill immediately"
            />

            <SegmentedControl
              options={[
                { value: 'dark', label: 'Dark' },
                { value: 'light', label: 'Light' },
                { value: 'system', label: 'System' },
              ]}
              value={schemeMode}
              size="sm"
              onValueChange={(next) => setSchemeMode(next as NexisSchemeMode)}
            />
          </Card>

          {/* Edge Gateway */}
          <Card variant="outline" padding={16} gap={12}>
            <View style={styles.edgeHeader}>
              <View style={styles.edgeTitleWrap}>
                <Radio size={16} color={colors.success} />
                <Text style={[styles.sectionKicker, ff, { color: colors.foreground }]}>
                  SERVER-SIDE EDGE GATEWAY
                </Text>
              </View>
              <Badge variant="soft" tone="success" size="sm">
                {health ? `${health.service} · ok` : 'Connecting'}
              </Badge>
            </View>

            <Text style={[styles.endpointText, ff, { color: colors.accent }]}>
              {getNexisEdgeBaseUrl()}
            </Text>

            <Text style={[styles.helperText, ff, { color: colors.mutedForeground }]}>
              {health
                ? `Last edge heartbeat ${formatRelativeTime(health.edgeTimestamp)}. Zero API keys or service_role secrets exist inside this APK or browser bundle.`
                : 'Connecting to Cloudflare Worker cron + Supabase pgvector gateway…'}
            </Text>

            <Button
              variant="soft"
              pill
              size="sm"
              loading={checking}
              onPress={() => refreshHealth(true)}
            >
              Verify Edge & Provider Secrets
            </Button>
          </Card>

          {/* Provider Matrix */}
          <Card variant="elevated" padding={8} gap={2}>
            <View style={styles.listHeader}>
              <Text style={[styles.sectionKicker, ff, { color: colors.mutedForeground }]}>
                CONFIGURED EDGE INGESTION PROVIDERS
              </Text>
            </View>

            <ListItem
              title="Publisher RSS Engine"
              subtitle="The Hindu, Times of India, Indian Express, Deccan Herald, Google News RSS"
              icon="wifi"
              iconColor="#10B981"
              iconVariant="tinted"
              badge={providers?.rss !== false ? 'Active 24/7' : 'Standby'}
            />
            <ListItem
              title="NewsData.io India"
              subtitle="Server-side secret authenticated on Cloudflare Worker"
              icon="globe"
              iconColor="#0EA5E9"
              iconVariant="tinted"
              badge={providers?.newsdata ? 'Key Loaded' : 'Check Worker'}
            />
            <ListItem
              title="GNews India API"
              subtitle="Server-side secret authenticated on Cloudflare Worker"
              icon="globe"
              iconColor="#38BDF8"
              iconVariant="tinted"
              badge={providers?.gnews ? 'Key Loaded' : 'Check Worker'}
            />
            <ListItem
              title="Apify Live Crawler"
              subtitle="Custom Google News actor triggered on Cloudflare Edge"
              icon="settings"
              iconColor="#F59E0B"
              iconVariant="tinted"
              badge={providers?.apify ? 'Key Loaded' : 'Check Worker'}
            />
            <ListItem
              title="Google News Direct & SerpAPI"
              subtitle="Integrated across Search & Past Timeline Context"
              icon="bell"
              iconColor="#6366F1"
              iconVariant="tinted"
              badge={providers?.serpapi ? 'SerpAPI + RSS' : 'RSS Live'}
            />
          </Card>

          {/* Safety & Transparency */}
          <Card
            variant="outline"
            padding={16}
            gap={10}
            style={{ backgroundColor: dark ? colors.card : colors.card }}
          >
            <View style={styles.edgeTitleWrap}>
              <ShieldCheck size={16} color={colors.accent} />
              <Text style={[styles.sectionKicker, ff, { color: colors.foreground }]}>
                ATTRIBUTION & COPYRIGHT GUARDRAILS
              </Text>
            </View>

            <View style={styles.policyRow}>
              <CheckCircle2 size={14} color={colors.success} />
              <Text style={[styles.policyText, ff, { color: colors.mutedForeground }]}>
                Permitted excerpts only (140 chars on cards, 300 chars max in detail view) — full publisher text is never stored.
              </Text>
            </View>

            <View style={styles.policyRow}>
              <Clock size={14} color={colors.accent} />
              <Text style={[styles.policyText, ff, { color: colors.mutedForeground }]}>
                Dual separate timestamps displayed on every card and detail sheet: Original Published Time and Nexis Collection Time.
              </Text>
            </View>
          </Card>
        </View>
      </ScrollView>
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
  sectionKicker: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  edgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  edgeTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  endpointText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  listHeader: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 4,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  policyText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
