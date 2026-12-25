import { fireEvent, render, screen } from '@testing-library/react-native';

import { EntrySheet } from './EntrySheet';
import { FinanceProvider } from './FinanceContext';
import { EMPTY_DATA } from './model';
import { AppTheme } from '../theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));

const value = (label: string) => screen.getByLabelText(label).props.value;

test('lưu và ghi tiếp: xoá ô nhập để ghi khoản mới, lỗi thì giữ nguyên', async () => {
  const close = jest.fn();
  await render(<AppTheme><EntrySheet data={EMPTY_DATA} onClose={close} /></AppTheme>, { wrapper: FinanceProvider });
  await fireEvent.changeText(screen.getByLabelText('Số tiền'), '20000');
  await fireEvent.press(screen.getByText('Lưu và ghi tiếp'));
  expect(value('Số tiền')).toBe('20.000'); // chưa chọn khoản nhỏ

  await fireEvent.press(screen.getByText('Ăn uống'));
  await fireEvent.press(screen.getByText('Lưu và ghi tiếp'));
  expect(value('Số tiền')).toBe('');
  expect(screen.getByText('Đã lưu. Ghi khoản tiếp theo.')).toBeTruthy();
  expect(close).not.toHaveBeenCalled();
});
