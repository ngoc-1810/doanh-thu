import { File, Directory, Paths } from 'expo-file-system';
import { Platform, Share } from 'react-native';

import { describeEntry, entriesOf, formatDate, moneyIn, rootOf, toDateString, type Entry, type FinanceData } from './model';

export const HEADER = ['Ngày', 'Loại', 'Khoản', 'Ví', 'Số tiền', 'Ghi chú', 'Mục lớn', 'Địa điểm', 'Đi với'];

/** Mọi khoản đã ghi, mỗi khoản một dòng theo các cột của HEADER. Ngày dạng YYYY-MM-DD. */
export function toRows(data: FinanceData): (string | number)[][] {
  const amount = (t: Entry) => {
    if ('from' in t) return t.amount;
    const plus = 'person' in t ? moneyIn(t.type) : t.kind === 'income';
    return plus ? t.amount : -t.amount;
  };
  const type = (t: Entry) =>
    'from' in t ? 'Chuyển tiền' : 'person' in t ? 'Vay nợ' : t.kind === 'income' ? 'Thu' : 'Chi';
  return entriesOf(data).map((t) => {
    const { title, wallet } = describeEntry(data, t);
    const root = 'kind' in t && t.categoryId ? rootOf(data.categories, t.categoryId) : null;
    const parent = root && 'kind' in t && root !== t.categoryId ? data.categories.find((c) => c.id === root)!.name : '';
    return [t.date, type(t), title, wallet, amount(t), t.note, parent, ('kind' in t && t.place) || '', ('kind' in t && t.people) || ''];
  });
}

/** Mọi khoản đã ghi dưới dạng CSV, mở được bằng Excel và Google Sheets. */
export function toCsv(data: FinanceData): string {
  // Chữ mở đầu bằng = + - @ hoặc dấu tab thì Excel chạy như công thức, nên thêm dấu nháy; lúc nhập lại sẽ bỏ.
  const safe = (x: string | number) => (typeof x === 'string' ? x.replace(/^(?=[=+\-@\t\r])/, "'") : String(x));
  const rows = toRows(data).map(([date, ...rest]) => [formatDate(date as string), ...rest.map(safe)]);
  const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
  // Ký tự đầu báo cho Excel biết file dùng UTF-8, thiếu nó thì chữ có dấu bị lỗi.
  return `\uFEFF${[HEADER, ...rows]
    .map((row) => row.map(cell).join(','))
    .join('\r\n')}\r\n`;
}

const cancelled = (e: unknown) =>
  ['ERR_PICKER_CANCELLED', 'ERR_FILE_PICKING_CANCELLED'].includes((e as { code?: string }).code ?? '');

/** Bảng chia sẻ của iPhone, có mục Lưu vào Tệp. Trả về false khi người dùng đóng bảng. */
async function shareFile(name: string, text: string): Promise<boolean> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  return (await Share.share({ url: file.uri })).action !== Share.dismissedAction;
}

/** iPhone mở bảng chia sẻ; Android cho chọn thư mục để lưu. Trả về false khi người dùng đóng bảng chọn. */
export async function exportCsv(data: FinanceData): Promise<boolean> {
  const name = `thu-chi-${toDateString(new Date())}.csv`;
  if (Platform.OS === 'ios') return shareFile(name, toCsv(data));
  try {
    const directory = await Directory.pickDirectoryAsync();
    await directory.createFile(name, 'text/csv').write(toCsv(data));
    return true;
  } catch (e) {
    if (cancelled(e)) return false;
    throw e;
  }
}
