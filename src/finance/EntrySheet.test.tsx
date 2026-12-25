import { fireEvent, render, screen } from '@testing-library/react-native';

import { EntrySheet } from './EntrySheet';
import { FinanceProvider } from './FinanceContext';
import { EMPTY_DATA } from './model';
import { scanReceipt } from './receipt';
import { AppTheme } from '../theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('./receipt', () => ({ ...jest.requireActual('./receipt'), canScan: true, scanReceipt: jest.fn() }));

const scan = jest.mocked(scanReceipt);
const value = (label: string) => screen.getByLabelText(label).props.value;

test('quét hóa đơn điền số tiền và cửa hàng; huỷ hoặc lỗi thì giữ phần đang nhập', async () => {
  await render(<AppTheme><EntrySheet data={EMPTY_DATA} onClose={() => {}} /></AppTheme>, { wrapper: FinanceProvider });

  scan.mockResolvedValueOnce({ amount: 131_000, date: '2026-11-17', store: 'KOMOREBI MART' });
  await fireEvent.press(screen.getByLabelText('Quét hóa đơn'));
  expect(await screen.findByText(/Đã điền số tiền và ngày/)).toBeTruthy();
  expect(value('Số tiền')).toBe('131.000');
  expect(value('Ghi chú')).toBe('KOMOREBI MART');

  scan.mockResolvedValueOnce(null);
  await fireEvent.press(screen.getByLabelText('Chọn ảnh hóa đơn'));
  expect(value('Số tiền')).toBe('131.000');

  scan.mockRejectedValueOnce(new Error('Camera đang tắt'));
  await fireEvent.press(screen.getByLabelText('Quét hóa đơn'));
  expect(await screen.findByText('Camera đang tắt')).toBeTruthy();
  expect(value('Số tiền')).toBe('131.000');
});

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
