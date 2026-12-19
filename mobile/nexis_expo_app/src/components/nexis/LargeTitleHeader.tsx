import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Moon, RefreshCw, Sun } from 'lucide-react-native';

import { Badge } from '@/components/ui/badge';
import { alpha, useKit } from '@/lib/kit';
import { useNexisTheme } from '@/lib/kit-theme';

interface LargeTitleHeaderProps {
  title: string;
  subtitle: string;
  accent?: string;
  badgeLabel?: string;
  badgeTone?: 'accent' | 'success' | 'warning' | 'neutral';
  pulse?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function LargeTitleHeader({
  title,
  subtitle,
  accent,
  badgeLabel = 'EDGE 24/7',
  badgeTone = 'success',
  pulse = true,
  onRefresh,
  refreshing = false,
}: LargeTitleHeaderProps) {
  const { colors, dark, font } = useKit();
  const { toggleScheme } = useNexisTheme();
  const ff = font.family ? { fontFamily: font.family } : null;
  const tint = accent ?? colors.accent;

  return (
    <View style={styles.wrap}>
      <View style={styles.topMetaRow}>
        <Badge variant="dot" tone={badgeTone} size="sm" pulse={pulse}>
          {badgeLabel}
        </Badge>
        <View style={styles.actions}>
          {onRefresh ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh feed"
              onPress={onRefresh}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: alpha(tint, dark ? 0.14 : 0.1),
                  borderColor: alpha(tint, 0.28),
                },
              ]}
            >
              <RefreshCw
                size={15}
                color={tint}
                strokeWidth={2.2}
                style={refreshing ? styles.spinHint : undefined}
              />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onPress={toggleScheme}
            style={[
              styles.iconBtn,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            {dark ? (
              <Sun size={16} color="#F59E0B" strokeWidth={2.1} />
            ) : (
              <Moon size={16} color="#0284C7" strokeWidth={2.1} />
            )}
          </Pressable>
        </View>
      </View>

      <Text style={[styles.largeTitle, ff, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.subtitle, ff, { color: colors.mutedForeground }]}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
    marginBottom: 4,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinHint: {
    opacity: 0.55,
  },
  largeTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.9,
    lineHeight: 37,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 19,
  },
});
