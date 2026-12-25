import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

let db: Promise<SQLiteDatabase> | undefined;

// Cả app dùng chung một file dữ liệu trong máy. Mỗi phần tự tạo bảng của mình bằng CREATE TABLE IF NOT EXISTS.
export function openDb(): Promise<SQLiteDatabase> {
  return (db ??= openDatabaseAsync('quanly.db'));
}
