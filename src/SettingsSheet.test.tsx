import { fireEvent, render, screen } from '@testing-library/react-native';

import { FinanceProvider } from './finance/FinanceContext';
import { SettingsSheet } from './SettingsSheet';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));

test('đang sửa dở một khoản nhỏ thì chạm khoản khác không làm mất phần đang nhập', async () => {
  await render(<SettingsSheet onClose={() => {}} />, { wrapper: FinanceProvider });
  await fireEvent.press(await screen.findByText('Sữa'));
  await fireEvent.changeText(screen.getByLabelText('Tên khoản nhỏ'), 'Sữa tươi');
  await fireEvent.press(screen.getByText('Thể thao'));
  expect(screen.queryByText('Thêm khoản')).toBeNull();
  expect(screen.getByLabelText('Tên khoản nhỏ').props.value).toBe('Sữa tươi');

  await fireEvent.press(screen.getByText('Lưu khoản nhỏ'));
  expect(await screen.findByText('Sữa tươi')).toBeTruthy();
});
