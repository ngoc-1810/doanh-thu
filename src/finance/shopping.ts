import type { FinanceData, ShopItem } from './model';
import { readQuick } from './quick';

/** Thêm món từ câu như "2 hộp sữa 70k"; phần tiền thành giá dự tính. */
export function addItem(data: FinanceData, text: string, id: string, today: string): FinanceData {
  const { note, amount } = readQuick(data, text.trim(), today);
  const item: ShopItem = { id, name: note || text.trim(), ...(amount > 0 && { price: amount }) };
  return { ...data, shopping: [...(data.shopping ?? []), item] };
}

export const priceOf = (items: ShopItem[]) => items.reduce((sum, x) => sum + (x.price ?? 0), 0);

/** Phần điền sẵn cho khoản chi gộp các món đã mua. Các món khác mục nhau thì để trống mục cho người dùng chọn. */
export function toEntry(data: FinanceData, items: ShopItem[], today: string) {
  const found = new Set(
    items.map((x) => {
      const { kind, categoryId } = readQuick(data, x.name, today);
      return kind === 'expense' ? categoryId : null;
    }),
  );
  return {
    amount: priceOf(items),
    note: items.map((x) => x.name).join(', ').slice(0, 100),
    categoryId: found.size === 1 ? [...found][0] : null,
  };
}
