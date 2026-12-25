import { Directory, File } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

import { validateTask, type Task } from '../schedule/model';
import { cancelled } from './export';
import { parseSaved, toDateString, type FinanceData } from './model';

// tasks không có ở file sao lưu cũ chỉ gồm thu chi.
export type Backup = { finance: FinanceData; tasks?: Task[] };

const FOLDER_KEY = 'backup-folder';
const APP_FOLDER = 'Quanly';
let picked: Directory | null = null; // quyền vào thư mục đã chọn chỉ còn tới khi app đóng hẳn

/** Dùng nơi đã chọn, hoặc mở bảng chọn ngay tại nơi chọn lần trước. Trả về null khi người dùng đóng bảng chọn. */
async function inFolder<T>(work: (directory: Directory) => Promise<T>): Promise<T | null> {
  try {
    if (!picked) {
      picked = await Directory.pickDirectoryAsync((await Storage.getItem(FOLDER_KEY)) ?? undefined);
      Storage.setItem(FOLDER_KEY, picked.uri).catch(console.error);
    }
    return await work(picked);
  } catch (e) {
    picked = null; // lần sau cho chọn lại
    if (cancelled(e)) return null;
    throw e;
  }
}

const isAppFolder = (x: File | Directory) =>
  x instanceof Directory && new RegExp(`[/:]${APP_FOLDER}/?$`).test(decodeURIComponent(x.uri));

/** Thư mục riêng của app trong nơi đã chọn, hoặc chính nơi đó nếu người dùng chọn thẳng thư mục của app. */
const appFolder = (directory: Directory) =>
  isAppFolder(directory) ? directory : (directory.list().find(isAppFolder) as Directory | undefined);

/** Lưu một file mới vào thư mục của app, tự tạo thư mục nếu chưa có. Không ghi đè file cũ. */
export const saveBackup = (backup: Backup, now = new Date()) =>
  inFolder(async (directory) => {
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');
    const folder = appFolder(directory) ?? directory.createDirectory(APP_FOLDER);
    await folder
      .createFile(`sao-luu-${toDateString(now)}-${time}.json`, 'application/json')
      .write(JSON.stringify(backup));
    return true;
  });

/** Đọc file sao lưu mới nhất. */
export const loadBackup = () =>
  inFolder(async (directory) => {
    // Tên có ngày giờ nên so chữ là so thời gian.
    const timeOf = (x: File | Directory) => decodeURIComponent(x.uri).match(/sao-luu-([\d-]+)\.json$/)?.[1] ?? '';
    const [newest] = (appFolder(directory)?.list() ?? [])
      .filter((x): x is File => x instanceof File && timeOf(x) !== '')
      .sort((a, b) => (timeOf(a) < timeOf(b) ? 1 : -1));
    if (!newest) throw new Error(`Ở đây chưa có bản sao lưu. Hãy bấm lại rồi chọn nơi có thư mục ${APP_FOLDER}.`);
    return readBackup(newest);
  });

/** Cho chọn đúng một file sao lưu. */
export async function pickBackup(): Promise<Backup | null> {
  const file = await File.pickFileAsync({});
  return file.canceled ? null : readBackup(file.result);
}

async function readBackup(file: File): Promise<Backup> {
  const text = await file.text();
  try {
    const saved = JSON.parse(text);
    if (!saved.finance) return { finance: parseSaved(text) };
    if (!saved.tasks.every(isTask)) throw new Error();
    return { finance: parseSaved(JSON.stringify(saved.finance)), tasks: saved.tasks };
  } catch {
    throw new Error('File này không phải file sao lưu của app, hoặc đã hỏng. Dữ liệu trên máy không đổi.');
  }
}

const isTask = (t: Task) =>
  validateTask(t) === null && ['none', 'daily'].includes(t.repeat) && t.doneDays.every((d) => typeof d === 'string');
