import { fetchRate, parseDecimal, toVnd } from './currency';
import { MAX_AMOUNT, parseSaved } from './model';

test.each([
  ['12,5', 12.5], ['12.5', 12.5], ['25.400', 25400], ['25,400', 25400], ['1.234,56', 1234.56], ['0,125', 0.125],
  ['1.234.567', 1234567], ['12,', 12], [',5', 0.5], ['', 0], ['abc', 0],
])('đọc số %s', (text, value) => expect(parseDecimal(text)).toBe(value));

test('đổi ra số nguyên đồng, không vượt mức tối đa; tỷ giá đã lưu phải là số dương', () => {
  expect(toVnd(1.1, 25_400)).toBe(27_940);
  expect(toVnd(1e12, 1e12)).toBe(MAX_AMOUNT);
  const saved = (rates: unknown) => () => parseSaved(JSON.stringify({ ...parseSaved(null), rates }));
  expect(saved({ KRW: 18.4 })().rates).toEqual({ KRW: 18.4 });
  expect(saved({ KRW: 'x' })).toThrow();
});

test('tỷ giá trên mạng: làm tròn để đọc lại không nhầm hàng nghìn, trả lời lạ thì báo lỗi', async () => {
  const reply = (body: object) => jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce({ json: async () => body } as Response);
  reply({ rates: { VND: 26_312.4567 } });
  expect(await fetchRate('USD')).toBe(26_312);
  reply({ rates: { VND: 168.1239 } });
  const yen = await fetchRate('JPY');
  expect(parseDecimal(String(yen))).toBe(168.12);
  reply({ result: 'error' });
  await expect(fetchRate('USD')).rejects.toThrow();
});
