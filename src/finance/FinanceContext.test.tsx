import { act, render, waitFor } from '@testing-library/react-native';
import Storage from 'expo-sqlite/kv-store';

import { FinanceProvider, useFinance } from './FinanceContext';
import { addRecurring, EMPTY_DATA, saveCategory } from './model';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), getAllKeys: async () => [], setItem: jest.fn(async () => {}) },
}));

const getItem = Storage.getItem as jest.Mock;
const setItem = Storage.setItem as jest.Mock;
let finance: ReturnType<typeof useFinance>;

function Probe() {
  finance = useFinance();
  return null;
}

const renderProvider = () =>
  render(
    <FinanceProvider>
      <Probe />
    </FinanceProvider>,
  );

beforeEach(() => setItem.mockClear());

test('ghi khi dữ liệu chưa đọc xong thì báo lỗi, đọc xong thì lưu được', async () => {
  let finishLoading!: (json: string | null) => void;
  getItem.mockReturnValue(new Promise((resolve) => (finishLoading = resolve)));
  await renderProvider();
  expect(() => finance.update((d) => saveCategory(d, { id: 'ca-phe', name: 'Cà phê' }))).toThrow();

  await act(async () => finishLoading(null));
  await act(async () => finance.update((d) => saveCategory(d, { id: 'ca-phe', name: 'Cà phê' })));
  expect(finance.data?.categories.at(-1)?.name).toBe('Cà phê');
  expect(setItem).toHaveBeenCalledTimes(1);
});

test('dữ liệu đã lưu bị hỏng thì báo lỗi và không ghi đè', async () => {
  getItem.mockResolvedValue('{hỏng');
  await renderProvider();
  await waitFor(() => expect(finance.error).not.toBeNull());
  expect(() => finance.update((d) => saveCategory(d, { id: 'ca-phe', name: 'Cà phê' }))).toThrow();
  expect(setItem).not.toHaveBeenCalled();
});

test('mở app thì tự ghi khoản lặp lại đã tới hạn và lưu lại', async () => {
  const input = { kind: 'income' as const, amount: 1000, wallet: 'cash', categoryId: null, note: '', date: '2026-01-15' };
  getItem.mockResolvedValue(JSON.stringify(addRecurring(EMPTY_DATA, input, 'month', '2026-01-15')));
  await renderProvider();
  await waitFor(() => expect(finance.data!.transactions.length).toBeGreaterThan(1));
  expect(setItem).toHaveBeenCalledTimes(1);
});
