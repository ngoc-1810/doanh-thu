import { File, Directory, Paths } from 'expo-file-system';
import { Platform, Share } from 'react-native';

import { describeEntry, entriesOf, formatDate, moneyIn, toDateString, type Entry, type FinanceData } from './model';

/** Mọi khoản đã ghi dưới dạng CSV, mở được bằng Excel và Google Sheets. */
export function toCsv(data: FinanceData): string {
  const amount = (t: Entry) => {
    if ('from' in t) return t.amount;
    const plus = 'person' in t ? moneyIn(t.type) : t.kind === 'income';
    return plus ? t.amount : -t.amount;
  };
  const type = (t: Entry) =>
    'from' in t ? 'Chuyển tiền' : 'person' in t ? 'Vay nợ' : t.kind === 'income' ? 'Thu' : 'Chi';
  const rows = entriesOf(data).map((t) => {
    const { title, wallet } = describeEntry(data, t);
    return [formatDate(t.date), type(t), title, wallet, String(amount(t)), t.note];
  });
  const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
  // Ký tự đầu báo cho Excel biết file dùng UTF-8, thiếu nó thì chữ có dấu bị lỗi.
  return `\uFEFF${[['Ngày', 'Loại', 'Khoản', 'Ví', 'Số tiền', 'Ghi chú'], ...rows]
    .map((row) => row.map(cell).join(','))
    .join('\r\n')}\r\n`;
}

export const cancelled = (e: unknown) =>
  ['ERR_PICKER_CANCELLED', 'ERR_FILE_PICKING_CANCELLED'].includes((e as { code?: string }).code ?? '');

/** iPhone mở bảng chia sẻ; Android cho chọn thư mục để lưu. Trả về false khi người dùng đóng bảng chọn. */
export async function exportCsv(data: FinanceData): Promise<boolean> {
  const name = `thu-chi-${toDateString(new Date())}.csv`;
  if (Platform.OS === 'ios') {
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    await file.write(toCsv(data));
    return (await Share.share({ url: file.uri })).action !== Share.dismissedAction;
  }
  try {
    const directory = await Directory.pickDirectoryAsync();
    await directory.createFile(name, 'text/csv').write(toCsv(data));
    return true;
  } catch (e) {
    if (cancelled(e)) return false;
    throw e;
  }
}
