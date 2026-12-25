import { Tabs } from 'expo-router/js-tabs';
import { Platform, View, type ColorValue } from 'react-native';

import { FinanceProvider } from '@/finance/FinanceContext';
import { NotificationHandler } from '@/notifications';
import { SummaryReminders } from '@/summary/SummaryReminders';
import { AppTheme, useColors } from '@/theme';
import { Icon, type IconName } from '@/ui';

const icon = (name: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    const c = useColors();
    return (
      <View style={{ paddingHorizontal: 14, paddingVertical: 2, borderRadius: 14, backgroundColor: focused ? c.tint : undefined }}>
        <Icon name={name} color={color} />
      </View>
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
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // flexShrink: mặc định nhãn bị ép thấp, mất dấu nặng của "Lịch".
        tabBarLabelStyle: { flexShrink: 0, lineHeight: 14, fontWeight: '600' },
        tabBarIconStyle: { width: 56 },
        tabBarStyle: { backgroundColor: c.card, borderTopWidth: 0, boxShadow: '0 -4px 16px rgba(16, 32, 56, 0.08)' },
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
