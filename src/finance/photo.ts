import Storage from 'expo-sqlite/kv-store';

import { booksOf } from './books';
import type { FinanceData } from './model';

/** Một dòng chữ trong ảnh; y tính từ trên xuống, cùng đơn vị với height. */
export type OcrLine = { text: string; x: number; y: number; height: number };

const KEY = 'anh-';

/** Ảnh dạng base64 nằm trên máy này, hoặc null. */
export const getPhoto = (id: string) => Storage.getItem(KEY + id);
export const keepPhoto = (id: string, base64: string) => Storage.setItem(KEY + id, base64);

/** Nhãn bên trái và số tiền bên phải là hai dòng chữ riêng, nên phải ghép lại theo độ cao. */
export function toText(lines: OcrLine[]): string {
  const rows: OcrLine[][] = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y)) {
    const row = rows.at(-1);
    if (row && line.y - row[0].y < Math.min(line.height, row[0].height) * 0.6) row.push(line);
    else rows.push([line]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x).map((l) => l.text).join(' ')).join('\n');
}

/** Mã các ảnh đang dùng trong mọi sổ, kể cả ở Khoản đã xoá. */
export const photoIds = (data: FinanceData): Set<string> =>
  new Set(booksOf(data).flatMap(({ data: d }) => [...d.transactions, ...(d.trash ?? [])].flatMap((t) => ('kind' in t && t.photo ? [t.photo, ...(t.photoMore ?? [])] : []))));

/** Dọn ảnh trên máy không còn khoản nào dùng. Chỉ gọi lúc mở app, vì form đang mở có thể giữ ảnh chưa lưu. */
export async function cleanPhotos(data: FinanceData) {
  const used = photoIds(data);
  for (const key of await Storage.getAllKeys()) {
    if (key.startsWith(KEY) && !used.has(key.slice(KEY.length))) await Storage.removeItem(key);
  }
}
