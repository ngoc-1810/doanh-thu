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

/** Các lựa chọn cách mấy ngày thì sao lưu; 0 là ngay khi có thay đổi. */
export const BACKUP_DAYS = [0, 1, 3, 7] as const;
export const backupName = (days: number) => (days ? `Mỗi ${days} ngày` : 'Ngay khi có thay đổi');

/** Lúc được sao lưu lần tới. Lưu ngay, hoặc chưa lưu lần nào, thì là null. */
export const nextBackup = (days: number | undefined, savedAt: string | null | undefined) =>
  days && savedAt ? new Date(new Date(savedAt).getTime() + days * 86_400_000).toISOString() : null;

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

/** Đổi chữ thành một số nguyên không âm (cyrb53). */
export function hash(text: string): number {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}
