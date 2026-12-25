import { File, Directory, Paths } from 'expo-file-system';
import { Platform, Share } from 'react-native';

import { describeEntry, entriesOf, formatDate, moneyIn, parseSaved, toDateString, type Entry, type FinanceData } from './model';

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

/** iPhone mở bảng chia sẻ; Android cho chọn thư mục để lưu. Trả về false khi người dùng đóng bảng chọn. */
async function saveFile(name: string, type: string, text: string): Promise<boolean> {
  if (Platform.OS === 'ios') {
    const file = new File(Paths.cache, name);
    file.create({ overwrite: true });
    await file.write(text);
    return (await Share.share({ url: file.uri })).action !== Share.dismissedAction;
  }
  try {
    const directory = await Directory.pickDirectoryAsync();
    await directory.createFile(name, type).write(text);
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_PICKER_CANCELLED') return false;
    throw e;
  }
}

const today = () => toDateString(new Date());

export const exportCsv = (data: FinanceData) => saveFile(`thu-chi-${today()}.csv`, 'text/csv', toCsv(data));

export const saveBackup = (data: FinanceData) =>
  saveFile(`sao-luu-thu-chi-${today()}.json`, 'application/json', JSON.stringify(data));

/** Cho chọn file sao lưu rồi đọc. Trả về null khi người dùng không chọn; báo lỗi khi file không đúng. */
export async function pickBackup(): Promise<FinanceData | null> {
  const picked = await File.pickFileAsync({});
  return picked.canceled ? null : parseSaved(await picked.result.text());
}
