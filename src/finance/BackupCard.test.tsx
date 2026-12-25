import { fireEvent, render, screen } from '@testing-library/react-native';
import { File } from 'expo-file-system';

import { BackupCard } from './BackupCard';
import { FinanceProvider, useFinance } from './FinanceContext';
import { EMPTY_DATA, formatVnd, totalBalance } from './model';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('expo-file-system', () => ({ File: { pickFileAsync: jest.fn() } }));

const { Text } = jest.requireActual('react-native');
function Page() {
  const { data } = useFinance();
  return data && <><Text>{`Tổng ${formatVnd(totalBalance(data))}`}</Text><BackupCard data={data} /></>;
}
const pickFile = (text: string) =>
  jest.mocked(File.pickFileAsync).mockResolvedValueOnce({ canceled: false, result: { text: async () => text } } as never);

test('khôi phục chỉ thay dữ liệu khi đã xác nhận, hoàn tác được, file hỏng thì không đổi gì', async () => {
  await render(<Page />, { wrapper: FinanceProvider });
  await screen.findByText('Tổng 0 đ');

  pickFile('{"version":2}');
  await fireEvent.press(screen.getByText('Khôi phục từ file'));
  expect(await screen.findByText(/không phải file sao lưu/)).toBeTruthy();

  pickFile(JSON.stringify({ ...EMPTY_DATA, openingBalances: { cash: 700_000, account: 0 } }));
  await fireEvent.press(screen.getByText('Khôi phục từ file'));
  await screen.findByText(/Thay dữ liệu đang có/);
  expect(screen.getByText('Tổng 0 đ')).toBeTruthy();
  await fireEvent.press(screen.getByText('Thay dữ liệu'));
  expect(await screen.findByText('Tổng 700.000 đ')).toBeTruthy();
  await fireEvent.press(screen.getByText('Hoàn tác khôi phục'));
  expect(await screen.findByText('Tổng 0 đ')).toBeTruthy();
  expect(screen.queryByText('Hoàn tác khôi phục')).toBeNull();
});
