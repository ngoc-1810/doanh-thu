import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

let db: Promise<SQLiteDatabase> | undefined;

// Cả app dùng chung một file dữ liệu trong máy. Mỗi phần tự tạo bảng của mình bằng CREATE TABLE IF NOT EXISTS.
export function openDb(): Promise<SQLiteDatabase> {
  // Mở sau kho cài đặt, không mở cùng lúc: bản web của expo-sqlite có lúc trả nhầm kho này thành kho kia, app thấy trống.
  return (db ??= Storage.getItem('finance').catch(() => null).then(() => openDatabaseAsync('quanly.db')));
}
