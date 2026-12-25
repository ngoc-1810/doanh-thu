import { requireOptionalNativeModule } from 'expo';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';

import { formatDate, MAX_AMOUNT, toPlain } from './model';
import { isDateString } from '../summary/period';

/** Một dòng chữ trong ảnh; y tính từ trên xuống. */
export type OcrLine = { text: string; x: number; y: number; height: number };
export type Receipt = { amount: number | null; date: string | null; store: string };

// Mã đọc chữ nằm ở modules/receipt-ocr. Expo Go và trình duyệt không có nên nút quét bị ẩn.
const ocr = requireOptionalNativeModule<{ readLines(uri: string): Promise<OcrLine[]> }>('ReceiptOcr');
export const canScan = ocr !== null;

/** Chụp hoặc chọn ảnh rồi đọc ngay trên máy; ảnh không được lưu hay gửi đi. Trả về null khi người dùng huỷ. */
export async function scanReceipt(from: 'camera' | 'library', today: string): Promise<Receipt | null> {
  if (from === 'camera' && !(await requestCameraPermissionsAsync()).granted) {
    throw new Error('Camera đang tắt cho app này. Hãy bật trong phần Cài đặt của điện thoại.');
  }
  const picked = await (from === 'camera' ? launchCameraAsync : launchImageLibraryAsync)({ mediaTypes: ['images'] });
  if (picked.canceled) return null;
  return readReceipt(await ocr!.readLines(picked.assets[0].uri), today);
}

// Xếp theo độ chắc chắn: số phải trả sau giảm giá đứng trước tổng tiền hàng.
const TOTAL = [/thanh toan|phai tra/, /tong cong/, /tong tien|grand total/, /\btong\b|\btotal\b/];
// Tiền khách đưa thường lớn hơn tổng, nên không được nhầm hai số này.
const NOT_TOTAL =
  /khach|thua|tra lai|tien mat|tam tinh|sub ?total|giam|chiet khau|thue|\bvat\b|so luong|\bsl\b|hinh thuc|chuyen khoan|\bthe\b|cash|change/;

/** Tìm tổng tiền, ngày và tên cửa hàng trong các dòng chữ của hóa đơn. Không chắc thì để null. */
export function readReceipt(lines: OcrLine[], today: string): Receipt {
  const rows = toRows(lines);
  return { amount: findTotal(rows), date: findDate(rows, today), store: findStore(rows) };
}

/** Nhãn bên trái và số tiền bên phải là hai dòng chữ riêng, nên phải ghép lại theo độ cao. */
function toRows(lines: OcrLine[]): string[] {
  const rows: OcrLine[][] = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    if (row && line.y - row[0].y < Math.min(line.height, row[0].height) * 0.6) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x).map((l) => l.text).join(' '));
}

function findTotal(rows: string[]): number | null {
  const labels = rows.map(toPlain);
  for (const pattern of TOTAL) {
    for (let i = rows.length - 1; i >= 0; i--) {
      if (!pattern.test(labels[i]) || NOT_TOTAL.test(labels[i])) continue;
      const below = labels[i + 1] !== undefined && !NOT_TOTAL.test(labels[i + 1]) ? moneyIn(rows[i + 1]) : [];
      const amount = moneyIn(rows[i]).at(-1) ?? below.at(-1);
      if (amount) return amount;
    }
  }
  return null;
}

/** Tên cửa hàng thường là dòng chữ đầu tiên không có số. Không có trong ba dòng đầu thì để trống. */
const findStore = (rows: string[]) =>
  rows.slice(0, 3).find((row) => /[a-z]{2}/.test(toPlain(row)) && !/\d|hoa don|phieu|receipt|invoice/.test(toPlain(row))) ?? '';

/** Các số tiền trong một dòng: 131.000, 131,000, 131 000 hoặc 131000. */
function moneyIn(row: string): number[] {
  return [...row.matchAll(/(?<![\d.,/:-])(\d{1,3}(?:[., ]\d{3})+|\d{4,9})(?:[.,]00)?(?![\d/:-]|[.,]\d)/g)]
    .map((m) => Number(m[1].replace(/\D/g, '')))
    .filter((n) => n >= 1000 && n <= MAX_AMOUNT);
}

function findDate(rows: string[], today: string): string | null {
  for (const row of rows) {
    const dayFirst = row.match(/(?<!\d)(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/);
    const yearFirst = row.match(/(?<!\d)(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?!\d)/);
    const [year, month, day] = yearFirst
      ? yearFirst.slice(1)
      : dayFirst ? [dayFirst[3].padStart(4, '20'), dayFirst[2], dayFirst[1]] : [];
    if (!year) continue;
    const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    if (isDateString(date) && date <= today) return date;
  }
  return null;
}

/** Câu báo kết quả để người dùng kiểm tra lại. */
export function receiptMessage({ amount, date }: Receipt): string {
  if (!amount && !date) return 'Không đọc được hóa đơn. Hãy chụp rõ, thẳng và đủ sáng, hoặc tự nhập.';
  if (!amount) return `Chỉ đọc được ngày ${formatDate(date!)}. Hãy tự nhập số tiền.`;
  return date
    ? 'Đã điền số tiền và ngày. Hãy xem lại trước khi lưu.'
    : 'Đã điền số tiền, chưa đọc được ngày. Hãy xem lại trước khi lưu.';
}
