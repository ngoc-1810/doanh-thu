import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, Text, useColorScheme } from 'react-native';

import { FinanceProvider } from '@/finance/FinanceContext';
import { NotificationHandler } from '@/notifications';
import { SummaryReminders } from '@/summary/SummaryReminders';

const icon = (emoji: string) =>
  function TabIcon({ size }: { size: number }) {
    return <Text style={{ fontSize: size - 4 }}>{emoji}</Text>;
  };

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
      {Platform.OS !== 'web' && <NotificationHandler />}
      <FinanceProvider>
        <SummaryReminders />
        <Tabs>
          <Tabs.Screen name="index" options={{ title: 'Lịch', tabBarIcon: icon('📅') }} />
          <Tabs.Screen name="thu-chi" options={{ title: 'Thu chi', tabBarIcon: icon('💰') }} />
          <Tabs.Screen name="tong-ket" options={{ title: 'Tổng kết', tabBarIcon: icon('📊') }} />
          <Tabs.Screen name="thu-nhac" options={{ title: 'Thử nhắc', tabBarIcon: icon('🔔') }} />
        </Tabs>
      </FinanceProvider>
    </ThemeProvider>
  );
}
