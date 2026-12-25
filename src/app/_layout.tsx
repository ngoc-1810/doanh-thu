import { GlassView } from 'expo-glass-effect';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, StyleSheet, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FinanceProvider } from '@/finance/FinanceContext';
import { GLASS, useDuration } from '@/motion';
import { NotificationHandler } from '@/notifications';
import { SummaryReminders } from '@/summary/SummaryReminders';
import { AppTheme, useColors } from '@/theme';
import { Icon, type IconName } from '@/ui';

const icon = (name: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    const c = useColors();
    return (
      <Animated.View
        style={{
          paddingHorizontal: 14, paddingVertical: 2, borderRadius: 14,
          backgroundColor: focused ? c.tint : `${c.accent}00`, transform: [{ scale: focused ? 1 : 0.92 }],
          transitionProperty: ['backgroundColor', 'transform'], transitionDuration: useDuration(220),
        }}
      >
        <Icon name={name} color={color} />
      </Animated.View>
    );
  };

export default function RootLayout() {
  return (
    <AppTheme>
      {Platform.OS !== 'web' && <NotificationHandler />}
      <FinanceProvider>
        <SummaryReminders />
        <AppTabs />
      </FinanceProvider>
    </AppTheme>
  );
}

function AppTabs() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const moving = useDuration(1) > 0;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: moving ? 'shift' : 'none',
        // flexShrink: mặc định nhãn bị ép thấp, mất dấu nặng của "Lịch".
        tabBarLabelStyle: { flexShrink: 0, lineHeight: 14, fontWeight: '600' },
        tabBarIconStyle: { width: 56 },
        // Có kính thì thanh tab nổi trên nội dung; chỗ chừa cuối trang là TAB_SPACE.
        tabBarBackground: GLASS
          ? () => <GlassView style={[StyleSheet.absoluteFill, styles.glass]} colorScheme={c.dark ? 'dark' : 'light'} />
          : undefined,
        tabBarStyle: GLASS
          ? [styles.floating, { bottom: Math.max(bottom - 12, 12) }]
          : { backgroundColor: c.card, borderTopWidth: 0, boxShadow: '0 -4px 16px rgba(16, 32, 56, 0.08)' },
      }}
    >
      {/* Lịch luôn được nạp khi mở app, vì chính màn hình này đặt lại lời nhắc và nhận nút Hoàn thành trên thông báo. */}
      <Tabs.Screen name="lich" options={{ title: 'Lịch', tabBarIcon: icon('calendar-month'), lazy: false }} />
      <Tabs.Screen name="thu-chi" options={{ title: 'Thu chi', tabBarIcon: icon('wallet') }} />
      <Tabs.Screen name="index" options={{ title: 'Trang chủ', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="tong-ket" options={{ title: 'Tổng kết', tabBarIcon: icon('chart-pie') }} />
      <Tabs.Screen name="tai-khoan" options={{ title: 'Tài khoản', tabBarIcon: icon('account') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glass: { borderRadius: 31 },
  floating: {
    position: 'absolute', start: 16, end: 16, height: 62, paddingTop: 6, paddingBottom: 6, paddingHorizontal: 6,
    borderTopWidth: 0, backgroundColor: 'transparent',
  },
});
