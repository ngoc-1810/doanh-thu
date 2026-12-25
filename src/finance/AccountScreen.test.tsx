import { fireEvent, render, screen } from '@testing-library/react-native';

import { AccountScreen } from './AccountScreen';
import { FinanceProvider } from './FinanceContext';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));

test('đang sửa dở một khoản nhỏ thì chạm khoản khác không làm mất phần đang nhập', async () => {
  await render(<AccountScreen />, { wrapper: FinanceProvider });
  await fireEvent.press(await screen.findByText('Khoản chi và ngân sách'));
  await fireEvent.press(await screen.findByText('Sữa'));
  await fireEvent.changeText(screen.getByLabelText('Tên khoản nhỏ'), 'Sữa tươi');
  await fireEvent.press(screen.getByText('Thể thao'));
  expect(screen.queryByText('Thêm khoản')).toBeNull();
  expect(screen.getByLabelText('Tên khoản nhỏ').props.value).toBe('Sữa tươi');

  await fireEvent.changeText(screen.getByLabelText('Ngân sách mỗi tháng'), '300000');
  await fireEvent.press(screen.getByText('Lưu khoản nhỏ'));
  expect(await screen.findByText('Sữa tươi')).toBeTruthy();
  expect(screen.getByText('300.000 đ/tháng')).toBeTruthy();
});
