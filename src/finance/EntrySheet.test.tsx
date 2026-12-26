import { fireEvent, render, screen } from '@testing-library/react-native';

import { EntrySheet } from './EntrySheet';
import { FinanceProvider } from './FinanceContext';
import { addTransaction, EMPTY_DATA, toDateString } from './model';
import { addPhoto } from './photo';
import { AppTheme } from '../theme';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), getAllKeys: async () => [], setItem: jest.fn(async () => {}) },
}));

jest.mock('./photo', () => ({ addPhoto: jest.fn(), cleanPhotos: async () => {} }));
jest.mock('../account/AccountContext', () => ({ useAccount: () => ({ loadPhoto: async () => 'xx' }) }));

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

test('dán chữ hóa đơn vào ô Ghi nhanh thì điền sẵn, không thấy tổng tiền thì báo', async () => {
  await render(<AppTheme><EntrySheet data={EMPTY_DATA} onClose={() => {}} /></AppTheme>, { wrapper: FinanceProvider });
  const paste = (text: string) => fireEvent.changeText(screen.getByLabelText('Ghi nhanh bằng một câu'), text);
  await paste('KOMOREBI MART\nTổng cộng 131.000');
  expect(value('Số tiền')).toBe('131.000');
  expect(value('Ghi chú')).toBe('KOMOREBI MART');
  expect(screen.getByText(/Đã đọc hóa đơn/)).toBeTruthy();
  await paste('KOMOREBI MART\nCảm ơn quý khách');
  expect(value('Số tiền')).toBe('');
  expect(screen.getByText(/Chưa đọc được tổng tiền/)).toBeTruthy();
});

test('hay ghi: chạm một cái là điền đủ số tiền, mục và ghi chú', async () => {
  const today = toDateString(new Date());
  let data = EMPTY_DATA;
  for (let i = 0; i < 3; i++) {
    data = addTransaction(data, { kind: 'expense', amount: 35_000, wallet: 'cash', categoryId: 'an-uong', note: 'cà phê', date: today });
  }
  await render(<AppTheme><EntrySheet data={data} onClose={() => {}} /></AppTheme>, { wrapper: FinanceProvider });
  await fireEvent.press(screen.getByLabelText('Hay ghi: cà phê, 35.000 đ'));
  expect(value('Số tiền')).toBe('35.000');
  expect(value('Ghi chú')).toBe('cà phê');
  expect(screen.getByRole('radio', { name: /Ăn uống/ })).toBeChecked();
});

test('chụp hoá đơn: điền số tiền và đính ảnh; đã gõ số tiền thì chỉ đính ảnh; huỷ hoặc lỗi thì giữ nguyên', async () => {
  const add = jest.mocked(addPhoto);
  await render(<AppTheme><EntrySheet data={EMPTY_DATA} onClose={() => {}} /></AppTheme>, { wrapper: FinanceProvider });
  add.mockRejectedValueOnce(new Error('Camera đang tắt'));
  await fireEvent.press(screen.getByLabelText('Chụp hoá đơn'));
  expect(await screen.findByText('Camera đang tắt')).toBeTruthy();
  add.mockResolvedValueOnce(null);
  await fireEvent.press(screen.getByLabelText('Chụp hoá đơn'));
  expect(screen.queryByText('Bỏ ảnh')).toBeNull();

  add.mockResolvedValueOnce({ id: 'a', text: 'KOMOREBI MART\nTổng cộng 131.000' });
  await fireEvent.press(screen.getByLabelText('Chụp hoá đơn'));
  expect(await screen.findByLabelText('Xem ảnh hoá đơn')).toBeTruthy();
  expect(value('Số tiền')).toBe('131.000');
  expect(value('Ghi chú')).toBe('KOMOREBI MART');
  expect(value('Ghi nhanh bằng một câu')).toBe('');

  add.mockResolvedValueOnce({ id: 'b', text: 'QUÁN KHÁC\nTổng cộng 50.000' });
  await fireEvent.press(screen.getByLabelText('Chọn ảnh từ thư viện'));
  expect(await screen.findByText('Đã đính ảnh.')).toBeTruthy();
  expect(value('Số tiền')).toBe('131.000');
  await fireEvent.press(screen.getByText('Bỏ ảnh'));
  expect(screen.queryByText('Bỏ ảnh')).toBeNull();
});
