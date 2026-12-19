import type { ImageSourcePropType } from 'react-native';

import type { TabIconPreset } from '@/lib/tab-icons';

export {
  asFamily,
  ICON_SETS,
  iconFont,
  icoMoon,
  resolveIconLibrary,
  resolveIconNames,
} from '@/lib/tab-icons';
export type { IconSetName, TabIconPreset } from '@/lib/tab-icons';

/**
 * Edit this file only — tabs, labels, icons, colors, and screen copy.
 * Each tab needs a route file: src/app/(tabs)/{name}.tsx — `npx @expokit/cli@latest update`
 * creates a missing one.
 *
 * Icons (pick one per tab):
 *   icon: { set: 'Ionicons', name: 'home-outline', selected: 'home' }
 *   library + iconName (any package with getImageSource)
 *   src: require('../assets/icon.png') — or { default, selected }. SVG kits (Hugeicons, Lucide,
 *     Tabler): npx @expokit/cli@latest icons --from hugeicons --names Home01Icon --out assets/tab-icons
 */

export interface TabItem {
  /** Route name — file under (tabs)/ must match (e.g. index, explore) */
  name: string;
  title: string;
  description?: string;
  accent?: string;
  hidden?: boolean;
  hiddenLabel?: boolean;
  badge?: string;
  sf?: string | { default: string; selected: string };
  /** Preset — no import needed */
  icon?: TabIconPreset;
  /** Advanced — any icon-font module or iconFont() / icoMoon() */
  library?: unknown;
  iconName?: string;
  iconSelected?: string;
  src?:
    | ImageSourcePropType
    | { default: ImageSourcePropType; selected: ImageSourcePropType };
}

export const TAB_BAR = {
  /** 'automatic' | 'never' | 'onScrollDown' | 'onScrollUp' — the glass fallback supports all but 'automatic' (treated as onScrollDown). */
  minimizeBehavior: 'onScrollDown' as 'automatic' | 'never' | 'onScrollDown' | 'onScrollUp',
  /**
   * What to show where Liquid Glass is unavailable (iOS 18 and older, Android, web):
   *   'glass'  → floating blur pill that looks and collapses like Liquid Glass (default)
   *   'native' → plain system tab bar (UITabBar / Material bottom navigation)
   */
  legacy: 'glass' as 'glass' | 'native',
  /** 'auto' | 'selected' | 'labeled' | 'unlabeled' */
  labelVisibilityMode: 'labeled' as 'auto' | 'selected' | 'labeled' | 'unlabeled',
  /** null = transparent — only the floating glass pill shows (no solid bar fill). */
  backgroundColor: null as null,
  colors: {
    tint: { light: '#0284C7', dark: '#38BDF8' },
    inactive: { light: 'rgba(15,23,42,0.58)', dark: 'rgba(226,232,240,0.62)' },
  },
  labelStyle: {
    fontSize: 10.5,
    fontWeight: '500' as const,
    selectedFontWeight: '700' as const,
  },
};

export const TABS: TabItem[] = [
  {
    name: 'index',
    title: 'Feed',
    description: 'India-first briefs and global impact intelligence powered by Nexis Edge.',
    accent: '#0EA5E9',
    sf: { default: 'newspaper', selected: 'newspaper.fill' },
    icon: { set: 'Ionicons', name: 'newspaper-outline', selected: 'newspaper' },
  },
  {
    name: 'karnataka',
    title: 'Karnataka',
    description: 'Live Karnataka political, civic, weather, tech, and cricket intelligence.',
    accent: '#F59E0B',
    sf: { default: 'mappin.and.ellipse', selected: 'mappin.circle.fill' },
    icon: { set: 'Ionicons', name: 'location-outline', selected: 'location' },
  },
  {
    name: 'search',
    title: 'Search',
    description: 'Semantic pgvector + live multi-provider intelligence search.',
    accent: '#10B981',
    sf: 'magnifyingglass',
    icon: { set: 'Ionicons', name: 'search-outline', selected: 'search' },
  },
  {
    name: 'saved',
    title: 'Saved',
    description: 'Offline bookmarked intelligence briefs.',
    accent: '#6366F1',
    sf: { default: 'bookmark', selected: 'bookmark.fill' },
    icon: { set: 'Ionicons', name: 'bookmark-outline', selected: 'bookmark' },
  },
  {
    name: 'settings',
    title: 'Settings',
    description: 'Edge providers, appearance, and strict attribution policies.',
    accent: '#64748B',
    sf: { default: 'gearshape', selected: 'gearshape.fill' },
    icon: { set: 'Ionicons', name: 'settings-outline', selected: 'settings' },
  },
];

export function getTab(name: string) {
  return TABS.find((tab) => tab.name === name);
}
