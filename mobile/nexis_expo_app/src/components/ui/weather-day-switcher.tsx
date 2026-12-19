import React, { useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BottomNav, useReduceMotion, type BottomNavItem } from './bottom-nav';

const skyIcons = {
  Sunny: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  Cloudy: 'M6 19a4 4 0 0 1-.4-8 6 6 0 0 1 11.8-1.4A4.7 4.7 0 0 1 17 19Z',
  'Light rain': 'M6 16a4 4 0 0 1-.4-8 6 6 0 0 1 11.8-1.4A4.7 4.7 0 0 1 17 16ZM6 20v1m6 0v2m6-3v1',
  Thunderstorms: 'M14 2 3 14h8l-1 8 11-13h-8Z',
};

function Rain() {
  const [fall] = useState(() => new Animated.Value(0));
  React.useEffect(() => {
    const loop = Animated.loop(Animated.timing(fall, {
      toValue: 1, duration: 1350, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    loop.start();
    return () => loop.stop();
  }, [fall]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [
      { translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-320, 0] }) },
      { translateX: fall.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
    ] }]}>
      {[0, 1].map(row => (
        <View key={row} style={{ position: 'absolute', top: row * 320, left: -row * 40, width: 360, height: 320 }}>
          {Array.from({ length: 23 }, (_, i) => (
            <View key={i} style={{
              position: 'absolute', left: (i * 137) % 358, top: (i * 83 + i * i) % 320,
              width: 1.5, height: 7 + i % 9, borderRadius: 1, opacity: 0.12 + i % 5 * 0.05,
              transform: [{ rotate: '7deg' }], backgroundColor: 'white',
            }} />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

type Sky = keyof typeof skyIcons;
export type ForecastDay = { day: string; sky: Sky; temp: number; high: number; low: number };

const palettes = {
  Sunny: ['#1e6ece', '#3484dd', '#468fe1', '#91abba'],
  Cloudy: ['#4d6984', '#637f98', '#849bb0', '#91a6b9'],
  'Light rain': ['#3d5063', '#4e6276', '#65798d', '#798da0'],
  Thunderstorms: ['#303945', '#434d5b', '#515d6d', '#687482'],
} as const;

function SkyLayer({ sky }: { sky: Sky }) {
  const id = 'sky' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const [top, middle, base, glow] = palettes[sky];
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0" stopColor={top} />
          <Stop offset="0.7" stopColor={middle} />
          <Stop offset="1" stopColor={base} />
        </LinearGradient>
        <RadialGradient id={id + 'haze'} cx="100%" cy="98%" rx="45%" ry="55%">
          <Stop offset="0" stopColor={glow} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
      <Rect width="100%" height="100%" fill={`url(#${id}haze)`} />
    </Svg>
  );
}

function WeatherIcon({ sky, size, color }: { sky: Sky; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={skyIcons[sky]} stroke={color} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

// Each changing glyph shares one native clock. Stationary digits and units stay sharp.
function Swap({ from, to, progress, delay = 0, icon = false, render }: {
  from: string; to: string; progress: Animated.Value; delay?: number; icon?: boolean;
  render: (value: string) => React.ReactNode;
}) {
  if (from === to) return <>{render(to)}</>;
  const mix = (start: number, end: number, a: number, b: number) =>
    progress.interpolate({ inputRange: [start + delay, end + delay], outputRange: [a, b], extrapolate: 'clamp' });
  return (
    <View>
      <Animated.View aria-hidden pointerEvents="none" style={[StyleSheet.absoluteFill, {
        opacity: mix(0, icon ? 0.52 : 0.24, 1, 0),
        transform: icon ? [{ scale: mix(0, 0.55, 1, 0.42) }] : [{ translateY: mix(0, 0.3, 0, -8) }],
      }]}>
        {render(from)}
      </Animated.View>
      <Animated.View style={{
        opacity: mix(0.12, 0.65, 0, 1),
        transform: icon ? [{ scale: mix(0.12, 0.88, 0.45, 1) }] : [{ translateY: mix(0.12, 0.76, 9, 0) }],
      }}>
        {render(to)}
      </Animated.View>
    </View>
  );
}

function Reading({ from, to, progress, large = false }: {
  from: number; to: number; progress: Animated.Value; large?: boolean;
}) {
  const previous = String(from).padStart(String(to).length);
  return (
    <View accessible accessibilityLabel={to + ' degrees'} style={{ flexDirection: 'row' }}>
      {Array.from(to + '°', (digit, i) => (
        <Swap key={i} from={digit === '°' ? digit : previous.charAt(i)} to={digit} progress={progress} delay={i * 0.075}
          render={value => <Text maxFontSizeMultiplier={1.2} style={large ? styles.temp : styles.range}>{value}</Text>} />
      ))}
    </View>
  );
}

/** Supply local forecast data in display order, using unique day names. */
export function WeatherDaySwitcher({ city, days, onDayChange }: {
  city: string; days: readonly ForecastDay[]; onDayChange?: (day: ForecastDay) => void;
}) {
  const reduce = useReduceMotion();
  const [selection, setSelection] = useState(() => ({
    current: days[0]?.day, previous: days[0]?.day, progress: new Animated.Value(1),
  }));
  const { current, previous, progress } = selection;
  const today = days.find(d => d.day === current) ?? days[0];
  const items = React.useMemo<BottomNavItem[]>(() => days.map(({ day, sky }) => ({
    key: day, label: day.slice(0, 3), accessibilityLabel: day,
    icon: ({ color }) => <WeatherIcon sky={sky} color={color} size={16} />,
  })), [days]);
  React.useEffect(() => {
    if (reduce || current === previous) return progress.setValue(1);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: 520, easing: Easing.bezier(0.32, 0, 0.22, 1), useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduce, current, previous]);
  if (!today) return null;
  const before = days.find(d => d.day === previous) ?? today;
  const { day, sky, temp, high, low } = today;
  const select = (name: string) => {
    const next = days.find(d => d.day === name);
    if (!next || name === day) return;
    setSelection({ current: name, previous: day, progress: new Animated.Value(reduce ? 1 : 0) });
    onDayChange?.(next);
  };
  return (
    <View style={styles.card}>
      {before.sky !== sky && <View pointerEvents="none" style={StyleSheet.absoluteFill}><SkyLayer sky={before.sky} /></View>}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: before.sky === sky ? 1 : progress }]}>
        <SkyLayer sky={sky} />
      </Animated.View>
      {(sky === 'Light rain' || sky === 'Thunderstorms') && !reduce && <Rain />}
      <View accessibilityLiveRegion="polite" style={{ padding: 24, paddingBottom: 16, gap: 2 }}>
        <Text numberOfLines={1} style={{ color: 'white', fontSize: 16, fontWeight: '500' }}>{city}</Text>
        <Text style={styles.range}>{day}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 10 }}>
          <Reading from={before.temp} to={temp} progress={progress} large />
          <Swap from={before.sky} to={sky} progress={progress} icon render={value => (
            <WeatherIcon sky={value as Sky} size={44} color={value === 'Sunny' || value === 'Thunderstorms' ? '#ffda64' : '#fff'} />
          )} />
        </View>
        <Swap from={before.sky} to={sky} progress={progress} delay={0.06}
          render={value => <Text style={{ color: 'white', fontSize: 13, fontWeight: '500' }}>{value}</Text>} />
        <View style={{ flexDirection: 'row' }}>
          <Text style={styles.range}>H:</Text>
          <Reading from={before.high} to={high} progress={progress} />
          <Text style={styles.range}> L:</Text>
          <Reading from={before.low} to={low} progress={progress} />
        </View>
      </View>
      <BottomNav variant="folio" items={items} value={day} onValueChange={select} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 300, overflow: 'hidden', borderRadius: 28, backgroundColor: '#59758e' },
  temp: { color: 'white', fontSize: 60, fontWeight: '500', lineHeight: 80, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  range: { color: '#ffffffdc', fontSize: 12, fontVariant: ['tabular-nums'] },
});
