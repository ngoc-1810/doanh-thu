import { requireOptionalNativeModule } from 'expo';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchCameraAsync, launchImageLibraryAsync, requestCameraPermissionsAsync } from 'expo-image-picker';
import Storage from 'expo-sqlite/kv-store';

import { booksOf } from './books';
import { newId, type FinanceData } from './model';

/** Một dòng chữ trong ảnh; y tính từ trên xuống, cùng đơn vị với height. */
export type OcrLine = { text: string; x: number; y: number; height: number };

// Mã đọc chữ nằm ở modules/receipt-ocr, chạy ngay trên máy. Trình duyệt không có thì chỉ đính ảnh.
const ocr = requireOptionalNativeModule<{ readLines(uri: string): Promise<OcrLine[]> }>('ReceiptOcr');

const KEY = 'anh-';
const MAX_CHARS = 900_000; // mỗi tài liệu Firestore chứa tối đa 1 MB

/** Ảnh dạng base64 nằm trên máy này, hoặc null. */
export const getPhoto = (id: string) => Storage.getItem(KEY + id);
export const keepPhoto = (id: string, base64: string) => Storage.setItem(KEY + id, base64);

export const MAX_PHOTOS = 10; // mỗi lần chọn
export type Added = { id: string; text: string };

/** Chụp một ảnh hoặc chọn nhiều ảnh, thu nhỏ, cất vào máy rồi đọc chữ trong ảnh. Trả về theo thứ tự chọn; người dùng huỷ thì trống. */
export async function addPhotos(from: 'camera' | 'library'): Promise<Added[]> {
  if (from === 'camera' && !(await requestCameraPermissionsAsync()).granted) {
    throw new Error('Camera đang tắt cho app này. Hãy bật trong phần Cài đặt của điện thoại.');
  }
  const picked = await (from === 'camera'
    ? launchCameraAsync({ mediaTypes: ['images'] })
    : launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, orderedSelection: true, selectionLimit: MAX_PHOTOS }));
  const added: Added[] = [];
  // Lần lượt từng ảnh, vì mở nhiều ảnh lớn cùng lúc dễ hết bộ nhớ.
  for (const image of (picked.assets ?? []).slice(0, MAX_PHOTOS)) added.push(await addOne(image));
  return added;
}

async function addOne({ uri, width, height }: { uri: string; width: number; height: number }): Promise<Added> {
  let base64 = '';
  for (const size of [1600, 1000, 600]) {
    const image = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > size) image.resize(width > height ? { width: size } : { height: size });
    const saved = await (await image.renderAsync()).saveAsync({ base64: true, compress: 0.5, format: SaveFormat.JPEG });
    base64 = saved.base64!.replace(/^data:[^,]*,/, ''); // trình duyệt trả kèm phần đầu data:
    if (base64.length <= MAX_CHARS) break;
  }
  if (base64.length > MAX_CHARS) throw new Error('Ảnh này quá lớn. Hãy chọn ảnh khác.');
  const id = newId();
  await keepPhoto(id, base64);
  // Đọc chữ hỏng thì vẫn giữ ảnh, người dùng tự nhập số tiền.
  const lines = await ocr?.readLines(uri).catch(() => []);
  return { id, text: toText(lines ?? []) };
}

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

/** Mã các ảnh đang dùng trong mọi sổ, kể cả ở Thùng rác và sổ đã xoá. */
export const photoIds = (data: FinanceData): Set<string> =>
  new Set([...booksOf(data), ...(data.bin ?? []).flatMap((r) => (r.type === 'book' ? [r.item] : []))].flatMap(({ data: d }) => [...d.transactions, ...(d.trash ?? [])].flatMap((t) => ('kind' in t && t.photo ? [t.photo, ...(t.photoMore ?? [])] : []))));

/** Dọn ảnh trên máy không còn khoản nào dùng. Chỉ gọi lúc mở app, vì form đang mở có thể giữ ảnh chưa lưu. */
export async function cleanPhotos(data: FinanceData) {
  const used = photoIds(data);
  for (const key of await Storage.getAllKeys()) {
    if (key.startsWith(KEY) && !used.has(key.slice(KEY.length))) await Storage.removeItem(key);
  }
}
