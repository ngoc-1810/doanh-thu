import { Tabs } from 'expo-router/js-tabs';
import { Platform, type ColorValue } from 'react-native';

import { FinanceProvider } from '@/finance/FinanceContext';
import { LockProvider } from '@/lock';
import { NotificationHandler } from '@/notifications';
import { SummaryReminders } from '@/summary/SummaryReminders';
import { AppTheme } from '@/theme';
import { Icon, type IconName } from '@/ui';

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon name={name} color={color} size={size} />;
  };

export default function RootLayout() {
  return (
    <AppTheme>
      {Platform.OS !== 'web' && <NotificationHandler />}
      <LockProvider>
        <FinanceProvider>
          <SummaryReminders />
          {/* flexShrink: mặc định nhãn bị ép thấp, mất dấu nặng của "Lịch". */}
          <Tabs screenOptions={{ headerShown: false, tabBarLabelStyle: { flexShrink: 0, lineHeight: 14 } }}>
            <Tabs.Screen name="index" options={{ title: 'Lịch', tabBarIcon: icon('calendar-month') }} />
            <Tabs.Screen name="thu-chi" options={{ title: 'Thu chi', tabBarIcon: icon('wallet') }} />
            <Tabs.Screen name="tong-ket" options={{ title: 'Tổng kết', tabBarIcon: icon('chart-pie') }} />
            <Tabs.Screen name="tai-khoan" options={{ title: 'Tài khoản', tabBarIcon: icon('account') }} />
          </Tabs>
        </FinanceProvider>
      </LockProvider>
    </AppTheme>
  );
}
