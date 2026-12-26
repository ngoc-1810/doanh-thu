import { Tabs } from 'expo-router/js-tabs';
import { Platform, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountProvider } from '@/account/AccountContext';
import { FinanceProvider } from '@/finance/FinanceContext';
import { GlassTabBar } from '@/GlassTabBar';
import { GLASS, useDuration } from '@/motion';
import { NotificationHandler } from '@/notifications';
import { SummaryReminders } from '@/summary/SummaryReminders';
import { AppTheme, useColors } from '@/theme';
import { Icon, type IconName } from '@/ui';

const icon = (name: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    const c = useColors();
    const duration = useDuration(220);
    if (GLASS) return <Icon name={name} color={color} size={28} />; // thanh kính tự vẽ ô chọn
    return (
      <Animated.View
        style={{
          paddingHorizontal: 14, paddingVertical: 2, borderRadius: 14,
          backgroundColor: focused ? c.tint : `${c.accent}00`, transform: [{ scale: focused ? 1 : 0.92 }],
          transitionProperty: ['backgroundColor', 'transform'], transitionDuration: duration,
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
        <AccountProvider>
          <AppTabs />
        </AccountProvider>
      </FinanceProvider>
    </AppTheme>
  );
}

function AppTabs() {
  const c = useColors();
  const moving = useDuration(1) > 0;
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      // Có kính thì thanh tab nổi trên nội dung; chỗ chừa cuối trang là TAB_SPACE.
      tabBar={GLASS ? (props) => <GlassTabBar {...props} /> : undefined}
      screenOptions={{
        headerShown: false,
        animation: moving ? 'shift' : 'none',
        // flexShrink: mặc định nhãn bị ép thấp, mất dấu nặng của "Lịch".
        tabBarLabelStyle: { flexShrink: 0, fontSize: 11, lineHeight: 15, fontWeight: '600' },
        tabBarIconStyle: { width: 56 },
        tabBarStyle: {
          height: 62 + bottom, paddingTop: 6, backgroundColor: c.card, borderTopWidth: 0,
          boxShadow: '0 -4px 16px rgba(16, 32, 56, 0.08)',
        },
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
