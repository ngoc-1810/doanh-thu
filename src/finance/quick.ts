import { addDays } from '../schedule/model';
import { readReceipt } from './receipt';
import { MAX_AMOUNT, toPlain, type FinanceData, type Transaction, type TransactionKind } from './model';

export type Quick = { amount: number; kind?: TransactionKind; categoryId: string | null; note: string; date: string };

const UNITS: Record<string, number> = {
  k: 1e3, nghin: 1e3, ngan: 1e3, tr: 1e6, trieu: 1e6, ty: 1e9, d: 1, dong: 1, vnd: 1,
};
const DAYS: Record<string, number> = { 'hom nay': 0, 'hom qua': -1, 'hom kia': -2 };

// Từ hay gặp của các mục có sẵn. Từ khớp dài nhất thắng, nên "trà sữa" không bị xếp vào Sữa.
const KEYWORDS: Record<string, string[]> = {
  'an-uong': ['ăn', 'uống', 'cơm', 'phở', 'bún', 'cà phê', 'cafe', 'trà sữa', 'bánh mì', 'nhậu', 'đi chợ'],
  'di-lai': ['xăng', 'grab', 'taxi', 'xe buýt', 'gửi xe', 'vé xe', 'sửa xe'],
  'dien-nuoc': ['tiền điện', 'tiền nước'],
  'lien-lac': ['nạp điện thoại', '4g', 'wifi', 'internet', 'tiền mạng'],
  'y-te': ['thuốc', 'khám', 'bệnh viện', 'nha sĩ'],
  'giao-duc': ['học phí', 'sách', 'khóa học'],
  'quan-ao': ['áo', 'quần', 'giày', 'dép', 'váy'],
  'do-dung': ['siêu thị', 'bột giặt', 'xà phòng', 'giấy vệ sinh'],
  'my-pham': ['son', 'kem chống nắng', 'sữa rửa mặt', 'dầu gội'],
  'giao-luu': ['đám cưới', 'sinh nhật', 'karaoke', 'xem phim'],
  'tien-nha': ['thuê nhà', 'tiền trọ'],
  'ban-hang': ['bán'],
  'duoc-tang': ['lì xì'],
};

export const isReceipt = (text: string) => text.trim().includes('\n');

/** Đọc câu như "cà phê 35k hôm qua". Nhiều dòng là chữ chép từ hóa đơn. Không chắc số tiền hay mục nào thì để trống cho người dùng tự chọn. */
export function readQuick(data: FinanceData, text: string, today: string): Quick {
  if (isReceipt(text)) {
    const { amount, date, store } = readReceipt(text, today);
    const category = findCategory(data, store);
    return {
      amount: amount ?? 0, kind: 'expense', note: store, date: date ?? today,
      categoryId: category && !category.income ? category.id : null,
    };
  }
  const words = addUp(text.normalize('NFC')).split(/\s+/).filter(Boolean);
  let date = today;
  const day = words.findIndex((_, i) => Object.hasOwn(DAYS, toPlain(words.slice(i, i + 2).join(' '))));
  if (day >= 0) date = addDays(today, DAYS[toPlain(words.splice(day, 2).join(' '))]);

  const found = findAmount(words.map(toPlain));
  if (found) words.splice(found.at, found.length);
  const note = words.join(' ');
  const category = findCategory(data, note);
  return {
    amount: found?.amount ?? 0,
    kind: category && (category.income ? 'income' : 'expense'),
    categoryId: category?.id ?? null,
    note,
    date,
  };
}

const TERM = '\\d[\\d.,]*(?:\\s?(?:k|ngh[iì]n|ng[aà]n|tri[eệ]u|tr|t[yỷ]|đồng|dong|vnd|đ|d)(?!\\p{L})\\d{0,3})?';
const SUM = new RegExp(`(?<=^|\\s)${TERM}(?:\\s*\\+\\s*${TERM})+(?=\\s|$)`, 'giu');

/** "trà sữa 50k+10k" thành "trà sữa 60000đ". Số không ghi đơn vị thì theo số sau: "50+10k" cũng là 60.000. */
const addUp = (text: string) =>
  text.replace(SUM, (sum) => {
    let unit: string | undefined;
    let total = 0;
    for (const term of sum.split('+').reverse()) {
      const [, digits, own, tail] = toPlain(term).replace(/\s/g, '').match(/^(\d[\d.,]*)([a-z]+)?(\d*)$/)!;
      unit = own ?? unit;
      const amount = toAmount(digits, own ?? (Number(digits) < 1000 ? unit : undefined), tail);
      if (amount === null) return sum;
      total += amount;
    }
    return total >= 1000 ? `${total}đ` : sum; // "combo 1+1" không phải tiền
  });

/** Số có đơn vị (35k, 2 triệu, 1tr2) được ưu tiên, để "2 ly cà phê 50k" ra 50.000. */
function findAmount(words: string[]) {
  let bare: { amount: number; at: number; length: number } | null = null;
  for (let at = 0; at < words.length; at++) {
    const joined = words[at + 1] in UNITS && /^[\d.,]+$/.test(words[at]);
    const match = (words[at] + (joined ? words[at + 1] : '')).match(/^(\d[\d.,]*)([a-z]+)?(\d{1,3})?$/);
    if (!match) continue;
    const [, digits, unit, tail] = match;
    const amount = toAmount(digits, unit, tail);
    if (!amount || amount > MAX_AMOUNT) continue;
    const hit = { amount, at, length: joined ? 2 : 1 };
    if (unit) return hit;
    if (amount >= 1000) bare = hit;
  }
  return bare;
}

function toAmount(digits: string, unit = 'd', tail = ''): number | null {
  if (!Object.hasOwn(UNITS, unit)) return null;
  // "45.000" là dấu ngăn hàng nghìn, còn "1,5tr" và "1.250tr" là phần lẻ.
  const grouped = UNITS[unit] < 1e6 && /^\d{1,3}([.,]\d{3})+$/.test(digits);
  const value = grouped ? Number(digits.replace(/\D/g, '')) : Number(digits.replace(',', '.'));
  return Number.isNaN(value) ? null : Math.round((value + Number(`0.${tail || 0}`)) * UNITS[unit]);
}

function findCategory(data: FinanceData, note: string) {
  if (!note) return undefined;
  // Người gõ không dấu thì so không dấu; gõ có dấu thì phân biệt, để "sửa" không thành "sữa".
  const lower = note.toLowerCase();
  const key = toPlain(note) === lower ? toPlain : (text: string) => text.toLowerCase();
  const live = data.categories.filter((c) => !c.deleted);
  // Đã từng ghi đúng câu này thì theo mục lần trước.
  const before = data.transactions.find((t) => key(t.note) === lower && live.some((c) => c.id === t.categoryId));
  if (before) return live.find((c) => c.id === before.categoryId);
  const score = (c: (typeof live)[number]) =>
    Math.max(
      0,
      ...[c.name, ...(KEYWORDS[c.id] ?? [])].map((word) => (` ${lower} `.includes(` ${key(word)} `) ? word.length : 0)),
    );
  const best = live.reduce((a, b) => (score(b) > score(a) ? b : a), live[0]);
  return best && score(best) > 0 ? best : undefined;
}

/** Các khoản giống hệt nhau đã ghi từ 3 lần trong 60 ngày qua, hay ghi nhất đứng trước, nhiều nhất 3 khoản. */
export function frequent(data: FinanceData, today: string): Transaction[] {
  const since = addDays(today, -60);
  const groups = new Map<string, Transaction[]>();
  for (const t of data.transactions) {
    const category = data.categories.find((x) => x.id === t.categoryId);
    if (t.date < since || !category || category.deleted) continue;
    const key = JSON.stringify([t.kind, t.categoryId, t.amount, toPlain(t.note)]);
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return [...groups.values()]
    .filter((g) => g.length >= 3)
    .sort((a, b) => b.length - a.length)
    .slice(0, 3)
    .map((g) => g.reduce((a, b) => (b.date > a.date ? b : a)));
}
