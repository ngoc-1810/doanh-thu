import { MAX_AMOUNT, toPlain } from './model';
import { isDateString } from '../summary/period';

export type Receipt = { amount: number | null; date: string | null; store: string };

// Xếp theo độ chắc chắn: số phải trả sau giảm giá đứng trước tổng tiền hàng.
const TOTAL = [/thanh toan|phai tra/, /tong cong/, /tong tien|grand total/, /\btong\b|\btotal\b/];
// Tiền khách đưa thường lớn hơn tổng, nên không được nhầm hai số này.
const NOT_TOTAL =
  /khach|thua|tra lai|tien mat|tam tinh|sub ?total|giam|chiet khau|thue|\bvat\b|so luong|\bsl\b|hinh thuc|chuyen khoan|\bthe\b|cash|change/;

// "Tổng cộng (đã gồm VAT)" vẫn là tổng tiền, không phải dòng tiền thuế.
const WITH_TAX = /(da )?(bao )?gom (ca )?(thue|vat)( gtgt| vat)?/g;

/** Tìm tổng tiền, ngày và tên cửa hàng trong chữ chép từ hóa đơn. Không chắc thì để null. */
export function readReceipt(text: string, today: string): Receipt {
  const rows = text.normalize('NFC').split('\n').map((row) => row.trim()).filter(Boolean);
  return { amount: findTotal(rows), date: findDate(rows, today), store: findStore(rows) };
}

function findTotal(rows: string[]): number | null {
  const labels = rows.map((row) => toPlain(row).replace(WITH_TAX, ''));
  for (const pattern of TOTAL) {
    for (let i = rows.length - 1; i >= 0; i--) {
      if (!pattern.test(labels[i]) || NOT_TOTAL.test(labels[i])) continue;
      // Nhãn và số bị chép thành hai cột rời thì số ngay dưới nhãn không chắc là của nhãn đó.
      const columns = isAmount(rows[i + 1]) && isAmount(rows[i + 2]);
      const below = isAmount(rows[i + 1]) && !columns ? moneyIn(rows[i + 1]) : [];
      const amount = moneyIn(rows[i]).at(-1) ?? below.at(-1);
      if (amount) return amount;
    }
  }
  return null;
}

/** Dòng chỉ có số tiền. */
const isAmount = (row = '') => moneyIn(row).length > 0 && !/[a-z]{2}/.test(toPlain(row).replace(/vnd|dong/g, ''));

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
