import { EMPTY_DATA, parseSaved, type ShopItem } from './model';
import { addItem, toEntry } from './shopping';

const TODAY = '2026-12-26';
const list = (...texts: string[]) => texts.reduce((d, text, i) => addItem(d, text, String(i), TODAY), EMPTY_DATA);

test('đọc tên món và giá, lưu lại được', () => {
  const data = list('2 hộp sữa 70k', 'giấy A4', '35k');
  expect(data.shopping).toEqual([{ id: '0', name: '2 hộp sữa', price: 70_000 }, { id: '1', name: 'giấy A4' }, { id: '2', name: '35k', price: 35_000 }]);
  expect(parseSaved(JSON.stringify(data))).toEqual(data);
  expect(() => parseSaved(JSON.stringify({ ...EMPTY_DATA, shopping: [{ id: '1', name: 'a', price: -1 }] }))).toThrow();
});

test('gộp thành một khoản chi: cùng mục thì điền mục, khác mục thì để trống', () => {
  const entry = (...texts: string[]) => toEntry(EMPTY_DATA, list(...texts).shopping as ShopItem[], TODAY);
  expect(entry('phở 40k', 'bánh mì 20k')).toEqual({ amount: 60_000, note: 'phở, bánh mì', categoryId: 'an-uong' });
  expect(entry('phở 40k', 'áo 200k', 'abc')).toEqual({ amount: 240_000, note: 'phở, áo, abc', categoryId: null });
});
