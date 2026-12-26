// Phần tính toán của đồng bộ, không đụng tới mạng hay màn hình.
import { booksOf, countAll } from '../finance/books';
import { entriesOf, formatVnd, totalBalance } from '../finance/model';
import type { Backup } from '../finance/backup';

/** Bản đang nằm trên tài khoản. time đổi mỗi lần có máy nào đó lưu. */
export type Remote = { time: string; empty: boolean; summary: string; savedAt: string; rev: string; parts: number };

export const isEmpty = ({ finance, tasks = [] }: Backup): boolean =>
  !finance.books?.length &&
  entriesOf(finance).length + tasks.length + (finance.events?.length ?? 0) + (finance.recurring?.length ?? 0) +
    (finance.shopping?.length ?? 0) === 0 &&
  Object.values(finance.openingBalances).every((v) => v === 0);

export const describe = ({ finance, tasks = [] }: Backup) =>
  `${finance.books?.length ? `${finance.books.length + 1} sổ, ` : ''}${countAll(finance)} khoản, tổng ${formatVnd(
    booksOf(finance).reduce((sum, b) => sum + totalBalance(b.data), 0),
  )}, ${tasks.length} việc trong lịch`;

/**
 * Lưu lên, tải xuống, hay phải hỏi. base là time của lần đồng bộ trước trên máy này, changed là máy đã đổi từ lần đó.
 * Không bao giờ tự thay một bên đang có dữ liệu chưa đồng bộ. Máy trống mà tài khoản có dữ liệu thì
 * cũng không tự lưu đè, vì có thể máy đọc lỗi.
 */
export function decide(x: { base?: string; changed: boolean; localEmpty: boolean; remote: Remote | null }) {
  const { base, changed, localEmpty, remote } = x;
  if (!remote) return 'push';
  if (remote.time === base) {
    if (!changed) return 'none';
    return localEmpty && !remote.empty ? 'ask' : 'push';
  }
  if (localEmpty || (base && !changed)) return 'pull';
  return remote.empty ? 'push' : 'ask';
}

/** Cắt chữ thành từng phần, vì mỗi tài liệu Firestore chứa tối đa 1 MB. Không cắt giữa một biểu tượng cảm xúc. */
export function split(text: string, size = 250_000): string[] {
  const parts: string[] = [];
  for (let i = 0; i < text.length;) {
    let end = Math.min(i + size, text.length);
    const code = text.charCodeAt(end - 1);
    if (end < text.length && code >= 0xd800 && code <= 0xdbff) end--;
    parts.push(text.slice(i, end));
    i = end;
  }
  return parts;
}

/** Dấu vết ngắn của dữ liệu (cyrb53), để biết máy có đổi gì từ lần đồng bộ trước không. */
export function digest(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${text.length}-${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}
