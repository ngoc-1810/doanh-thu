import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import { Platform, View, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountProvider, useAccount } from '@/account/AccountContext';
import { hasAccounts } from '@/account/config';
import { SignInScreen } from '@/account/ProfilePage';
import { FinanceProvider } from '@/finance/FinanceContext';
import { GLASS, useDuration } from '@/motion';
import { NotificationHandler } from '@/notifications';
import { SummaryReminders } from '@/summary/SummaryReminders';
import { AppTheme, useColors } from '@/theme';
import { Icon, type IconName } from '@/ui';
import { UpdatePopup } from '@/UpdatePopup';

const icon = (name: IconName) =>
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    const c = useColors();
    const duration = useDuration(220);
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

/** `sf` là hình của Apple (SF Symbols) cho thanh tab kính, `icon` cho các máy còn lại. */
const TABS = [
  { name: 'lich', title: 'Lịch', icon: icon('calendar-month'), sf: 'calendar' },
  { name: 'thu-chi', title: 'Thu chi', icon: icon('wallet'), sf: { default: 'creditcard', selected: 'creditcard.fill' } },
  { name: 'index', title: 'Trang chủ', icon: icon('home'), sf: { default: 'house', selected: 'house.fill' } },
  { name: 'tong-ket', title: 'Tổng kết', icon: icon('chart-pie'), sf: { default: 'chart.pie', selected: 'chart.pie.fill' } },
  { name: 'tai-khoan', title: 'Tài khoản', icon: icon('account'), sf: { default: 'person', selected: 'person.fill' } },
] as const;

export default function RootLayout() {
  return (
    <GestureHandlerRootView>
      <AppTheme>
        <FinanceProvider>
          <SummaryReminders />
          <AccountProvider>
            <Gate />
          </AccountProvider>
          <UpdatePopup />
        </FinanceProvider>
      </AppTheme>
    </GestureHandlerRootView>
  );
}

/** Phải đăng nhập mới vào được các tab. Đã đăng nhập từ trước thì mất mạng vẫn vào được. */
function Gate() {
  const c = useColors();
  const { ready, session } = useAccount();
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  if (!session && hasAccounts()) return <SignInScreen />;
  return (
    <>
      <AppTabs />
      {/* Đứng sau các tab, vì chạm thông báo thì chuyển tab ngay. */}
      {Platform.OS !== 'web' && <NotificationHandler />}
    </>
  );
}

function AppTabs() {
  const c = useColors();
  const moving = useDuration(1) > 0;
  const { bottom } = useSafeAreaInsets();
  // iOS 26: thanh tab kính do chính iPhone vẽ. Nó nằm đè lên nội dung, chỗ chừa cuối trang là TAB_SPACE nên tắt phần tự chừa.
  if (GLASS) {
    return (
      <NativeTabs tintColor={c.accent}>
        {TABS.map(({ name, title, sf }) => (
          <NativeTabs.Trigger key={name} name={name} disableAutomaticContentInsets>
            <NativeTabs.Trigger.Label>{title}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf={sf} />
          </NativeTabs.Trigger>
        ))}
      </NativeTabs>
    );
  }
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarInactiveTintColor: c.muted, // màu mặc định nhạt, khó đọc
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
      {TABS.map(({ name, title, icon: tabBarIcon }) => (
        <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon, lazy: name !== 'lich' }} />
      ))}
    </Tabs>
  );
}
