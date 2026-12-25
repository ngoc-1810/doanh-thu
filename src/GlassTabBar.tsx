import { GlassView } from 'expo-glass-effect';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { useColors } from './theme';

const SIDE = 16;
const PADDING = 5;
const HEIGHT = 68;
const SPRING = { damping: 22, stiffness: 260, mass: 0.7 };

/** Thanh tab kính nổi. Chạm hoặc giữ rồi kéo ngang: ô chọn chạy theo ngón tay, thả ở đâu thì mở tab đó. */
export function GlassTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const [held, setHeld] = useState<number | null>(null); // tab đang nằm dưới ngón tay
  const { routes, index } = state;
  const item = (width - 2 * SIDE - 2 * PADDING) / routes.length;
  const x = useSharedValue(index * item);
  const scale = useSharedValue(1);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { scale: scale.get() }] }));

  useEffect(() => {
    x.set(withSpring(index * item, SPRING));
  }, [index, item, x]);

  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);
  const at = (e: GestureResponderEvent) => {
    const from = e.nativeEvent.pageX - SIDE - PADDING;
    return { tab: clamp(Math.floor(from / item), routes.length - 1), left: clamp(from - item / 2, item * (routes.length - 1)) };
  };
  const open = (tab: number) => {
    const { key } = routes[tab];
    const event = emitter.emit({ type: 'tabPress', target: key, canPreventDefault: true });
    if (tab !== index && !event.defaultPrevented) navigateToTab(key);
  };
  const letGo = (tab: number) => {
    setHeld(null);
    scale.set(withSpring(1, SPRING));
    x.set(withSpring(tab * item, SPRING));
  };

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { bottom: Math.max(insets.bottom, 16) }]}
      onStartShouldSetResponderCapture={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const { tab } = at(e);
        setHeld(tab);
        scale.set(withSpring(1.12, SPRING));
        x.set(withSpring(tab * item, SPRING));
      }}
      onResponderMove={(e) => {
        const { tab, left } = at(e);
        setHeld(tab);
        x.set(withTiming(left, { duration: 60 }));
      }}
      onResponderRelease={(e) => {
        const { tab } = at(e);
        letGo(tab);
        open(tab);
      }}
      onResponderTerminate={() => letGo(index)}
    >
      <GlassView style={[StyleSheet.absoluteFill, { borderRadius: HEIGHT / 2 }]} colorScheme={c.dark ? 'dark' : 'light'} />
      <Animated.View style={[styles.pill, { width: item, backgroundColor: c.tint }, pill]}>
        <GlassView
          style={[StyleSheet.absoluteFill, styles.lens]}
          glassEffectStyle={{ style: held === null ? 'none' : 'clear', animate: true }}
          colorScheme={c.dark ? 'dark' : 'light'}
        />
      </Animated.View>
      {routes.map((route, i) => {
        const { title, tabBarIcon } = descriptors[route.key].options;
        const focused = i === (held ?? index);
        const color = focused ? c.accent : c.text;
        return (
          // Chạm tay do thanh tab xử lý; onPress dành cho trình đọc màn hình.
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={title}
            accessibilityState={{ selected: i === index }}
            onPress={() => open(i)}
            style={styles.item}
          >
            {tabBarIcon?.({ focused, color, size: 26 })}
            <Text numberOfLines={1} style={[styles.label, { color }]} maxFontSizeMultiplier={1.2}>{title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: SIDE, right: SIDE, height: HEIGHT, padding: PADDING, flexDirection: 'row' },
  pill: { position: 'absolute', left: PADDING, top: PADDING, bottom: PADDING, borderRadius: HEIGHT / 2 - PADDING },
  lens: { borderRadius: HEIGHT / 2 - PADDING },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 15, fontWeight: '600' },
});
