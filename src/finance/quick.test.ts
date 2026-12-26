import { addTransaction, adjustBalance, EMPTY_DATA, walletBalances } from './model';
import { frequent, readQuick } from './quick';

const TODAY = '2026-12-25';
const read = (text: string, data = EMPTY_DATA) => readQuick(data, text, TODAY);

test('đọc số tiền, mục, ghi chú và ngày từ một câu', () => {
  expect(read('cà phê 35k hôm qua')).toEqual({
    amount: 35_000, kind: 'expense', categoryId: 'an-uong', note: 'cà phê', date: '2026-12-24',
  });
  expect(read('Lương 9 triệu')).toMatchObject({ amount: 9_000_000, kind: 'income', categoryId: 'luong' });
});

test.each([
  ['1tr2', 1_200_000], ['1tr250', 1_250_000], ['1,5tr', 1_500_000], ['2k5', 2_500], ['45.000', 45_000],
  ['45.000 đ', 45_000], ['45000đ', 45_000], ['1.500k', 1_500_000], ['2 tỷ', 2_000_000_000], ['2 ly nước 50k', 50_000],
  ['4g 100k', 100_000], ['mua 2 cái', 0], ['1.2.3', 0], ['99999999 tỷ', 0], ['', 0],
])('số tiền trong "%s"', (text, amount) => expect(read(text).amount).toBe(amount));

test.each([
  ['trà sữa 50k+10k', 60_000, 'trà sữa'], ['trà sữa 50k + 10k', 60_000, 'trà sữa'], ['tra sua 50+10k', 60_000, 'tra sua'],
  ['50 nghìn + 10 nghìn trà sữa', 60_000, 'trà sữa'], ['1tr2+50k+5.000đ thuốc', 1_255_000, 'thuốc'], ['35.000+15.000 phở', 50_000, 'phở'],
  ['combo 1+1 trà sữa 50k', 50_000, 'combo 1+1 trà sữa'], ['1.2.3+4k', 0, '1.2.3+4k'],
])('cộng số trong "%s"', (text, amount, note) => expect(read(text)).toMatchObject({ amount, note }));

test('chọn mục: từ dài hơn thắng, phân biệt dấu, gõ không dấu vẫn ra, không chắc thì để trống', () => {
  expect(read('trà sữa 30k').categoryId).toBe('an-uong');
  expect(read('sữa 30k').categoryId).toBe('sua');
  expect(read('sửa máy 30k').categoryId).toBeNull();
  expect(read('do xang 50k').categoryId).toBe('di-lai');
  expect(read('abc 50k')).toMatchObject({ categoryId: null, kind: undefined, note: 'abc' });
});

test('theo mục của lần ghi trước cùng ghi chú', () => {
  const data = addTransaction(EMPTY_DATA, {
    kind: 'expense', amount: 1, wallet: 'cash', categoryId: 'giao-luu', note: 'Cà phê', date: TODAY,
  });
  expect(read('cà phê 35k', data).categoryId).toBe('giao-luu');
});

test('chỉnh số dư ghi đúng phần chênh lệch, khớp rồi thì không ghi gì', () => {
  const up = adjustBalance(EMPTY_DATA, 'cash', 50_000, TODAY);
  expect(up.transactions[0]).toMatchObject({ kind: 'income', amount: 50_000 });
  const down = adjustBalance(up, 'cash', 20_000, TODAY);
  expect(down.transactions[0]).toMatchObject({ kind: 'expense', amount: 30_000 });
  expect(walletBalances(down).cash).toBe(20_000);
  expect(adjustBalance(down, 'cash', 20_000, TODAY)).toBe(down);
});

test('dán chữ từ hóa đơn: lấy tổng tiền, ngày, cửa hàng; cửa hàng quen thì theo mục lần trước', () => {
  const receipt = 'KOMOREBI MART\n17/11/2026 18:24\nSữa tươi 32.000\nTổng cộng 131.000\nTiền khách đưa 200.000\n';
  expect(read(receipt)).toEqual({
    amount: 131_000, kind: 'expense', categoryId: null, note: 'KOMOREBI MART', date: '2026-11-17',
  });
  const data = addTransaction(EMPTY_DATA, {
    kind: 'expense', amount: 1, wallet: 'cash', categoryId: 'do-dung', note: 'Komorebi Mart', date: TODAY,
  });
  expect(read(receipt, data).categoryId).toBe('do-dung');
  expect(read('cà phê 35k\n').amount).toBe(35_000); // một dòng thì vẫn là câu ghi nhanh
});

test('hay ghi: từ 3 lần trong 60 ngày, không tính khoản cũ hay mục đã xoá', () => {
  const add = (data: typeof EMPTY_DATA, amount: number, date: string, times: number, categoryId = 'an-uong') =>
    Array.from({ length: times }).reduce<typeof EMPTY_DATA>(
      (d) => addTransaction(d, { kind: 'expense', amount, wallet: 'cash', categoryId, note: '', date }), data);
  let data = add(EMPTY_DATA, 35_000, '2026-12-20', 3);
  data = add(data, 50_000, '2026-12-21', 4);
  data = add(data, 20_000, '2026-12-21', 2);
  data = add(data, 90_000, '2026-01-01', 5);
  data = add(data, 70_000, '2026-12-21', 5, 'di-lai');
  data = { ...data, categories: data.categories.map((c) => (c.id === 'di-lai' ? { ...c, deleted: true } : c)) };
  expect(frequent(data, '2026-12-25').map((t) => t.amount)).toEqual([50_000, 35_000]);
});

test('gõ chữ lạ như constructor thì ngày vẫn là hôm nay', () => {
  expect(readQuick(EMPTY_DATA, 'constructor 35k', '2026-12-26')).toMatchObject({ amount: 35_000, date: '2026-12-26' });
});
