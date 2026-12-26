import { act, screen, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

import RootLayout from './app/_layout';

jest.mock('./db', () => jest.requireActual('./schedule/testing/fake-db'));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, getAllKeys: async () => [], setItem: async () => {}, getItemSync: () => null } }));
jest.mock('expo-glass-effect', () => ({ isLiquidGlassAvailable: () => true, isGlassEffectAPIAvailable: () => true }));

const page = (name: string) => () => <Text>{name}</Text>;

test('máy có kính: thanh tab của iPhone đủ năm tab, mở ở Trang chủ, bấm thì đổi tab', async () => {
  await renderRouter(
    { _layout: RootLayout, index: page('a'), lich: page('b'), 'thu-chi': page('c'), 'tong-ket': page('d'), 'tai-khoan': page('e') },
    { initialUrl: '/' },
  );
  jest.useRealTimers();
  const host = screen.container.queryAll((x) => typeof x.props.onTabSelected === 'function')[0];
  expect(host.props.navStateRequest.selectedScreenKey).toBe('index');
  const tabs = screen.container.queryAll((x) => !!x.props.screenKey);
  expect(tabs.map((x) => [x.props.screenKey, x.props.title])).toEqual([
    ['lich', 'Lịch'], ['thu-chi', 'Thu chi'], ['index', 'Trang chủ'], ['tong-ket', 'Tổng kết'], ['tai-khoan', 'Tài khoản'],
  ]);
  await screen.findByText('b', { includeHiddenElements: true }); // tab Lịch nạp sẵn để đặt lời nhắc
  await act(async () => host.props.onTabSelected({ nativeEvent: { selectedScreenKey: 'lich', provenance: 1, actionOrigin: 'user' } }));
  await waitFor(() => expect(screen).toHavePathname('/lich'));
});
