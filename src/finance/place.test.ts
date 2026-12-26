import { getCurrentPositionAsync, requestForegroundPermissionsAsync, reverseGeocodeAsync } from 'expo-location';

import { toCsv } from './export';
import { readImport } from './import';
import { addRecurring, addTransaction, EMPTY_DATA, parseSaved, searchEntries } from './model';
import { currentPlace } from './place';

jest.mock('expo-location', () => ({
  Accuracy: {}, requestForegroundPermissionsAsync: jest.fn(), getCurrentPositionAsync: jest.fn(), reverseGeocodeAsync: jest.fn(),
}));
const allow = (granted: boolean) => jest.mocked(requestForegroundPermissionsAsync).mockResolvedValueOnce({ granted } as never);
const at = () => jest.mocked(getCurrentPositionAsync).mockResolvedValueOnce({ coords: { latitude: 10.7769, longitude: 106.7009 } } as never);
const address = jest.mocked(reverseGeocodeAsync);

test('lấy vị trí: gộp địa chỉ không lặp, mất mạng thì dùng toạ độ, từ chối quyền thì không lấy', async () => {
  allow(true); at();
  address.mockResolvedValueOnce([{ name: '12 Lê Lợi', streetNumber: '12', street: 'Lê Lợi', district: 'Quận 1', city: 'Hồ Chí Minh' }] as never);
  expect(await currentPlace()).toBe('12 Lê Lợi, Quận 1, Hồ Chí Minh');
  allow(true); at();
  address.mockRejectedValueOnce(new Error('mạng'));
  expect(await currentPlace()).toBe('10.77690, 106.70090');
  allow(true);
  jest.mocked(getCurrentPositionAsync).mockRejectedValueOnce(new Error('tắt định vị'));
  await expect(currentPlace()).rejects.toThrow('Chưa lấy được vị trí');
  const calls = jest.mocked(getCurrentPositionAsync).mock.calls.length;
  allow(false);
  await expect(currentPlace()).rejects.toThrow('Vị trí đang tắt');
  expect(getCurrentPositionAsync).toHaveBeenCalledTimes(calls);
});

test('chờ quá 15 giây thì báo', async () => {
  jest.useFakeTimers();
  allow(true);
  jest.mocked(getCurrentPositionAsync).mockReturnValueOnce(new Promise(() => {}));
  const wait = expect(currentPlace()).rejects.toThrow('Chưa lấy được vị trí');
  await jest.advanceTimersByTimeAsync(15_000);
  await wait;
  jest.useRealTimers();
});

test('địa điểm và người đi cùng: tìm được, đọc lại được, xuất rồi nhập vẫn còn, không theo khoản lặp', () => {
  const input = { kind: 'expense' as const, amount: 1_000, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-12-25', place: 'Đà Lạt', people: 'Nam, Lan' };
  const data = addTransaction(EMPTY_DATA, input);
  expect(searchEntries(data, 'da lat')).toHaveLength(1);
  expect(searchEntries(data, 'lan')).toHaveLength(1);
  expect(parseSaved(JSON.stringify(data)).transactions[0]).toMatchObject({ place: 'Đà Lạt', people: 'Nam, Lan' });
  expect(readImport(EMPTY_DATA, toCsv(data)).transactions[0]).toMatchObject({ place: 'Đà Lạt', people: 'Nam, Lan' });
  const [r] = addRecurring(EMPTY_DATA, input, 'month', '2026-12-25').recurring!;
  expect(r).not.toHaveProperty('place');
  expect(r).not.toHaveProperty('people');
});
