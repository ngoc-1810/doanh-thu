// Mã giữ đăng nhập nằm trong Keychain của iPhone hoặc kho khoá của Android, không nằm chung file dữ liệu.
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

import type { Session } from './firebase';

const KEY = 'account';
// Kho thường chỉ còn ghi dấu này. iPhone giữ Keychain cả khi đã xoá app, nên cài mới (chưa có dấu) thì vẫn phải đăng nhập.
const MOVED = 'keychain';
// Vẫn đọc được khi màn hình khoá, vì nút Hoàn thành trên thông báo mở app ngầm. Không theo bản sao lưu sang máy khác.
const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export async function saveSession(session: Session) {
  const text = JSON.stringify(session);
  let kept = MOVED;
  try {
    await SecureStore.setItemAsync(KEY, text, OPTIONS);
  } catch {
    kept = text; // bản web, hoặc cách ký app không cho dùng Keychain: vẫn phải giữ được đăng nhập
  }
  await Storage.setItem(KEY, kept);
}

export async function loadSession(): Promise<Session | null> {
  const kept = await Storage.getItem(KEY);
  if (kept !== MOVED) {
    if (!kept) return null;
    const session: Session = JSON.parse(kept);
    await saveSession(session); // bản app cũ để ở kho thường, chuyển sang Keychain
    return session;
  }
  const text = await SecureStore.getItemAsync(KEY, OPTIONS);
  return text && JSON.parse(text);
}

export async function clearSession() {
  await Storage.removeItem(KEY);
  await SecureStore.deleteItemAsync(KEY, OPTIONS).catch(() => {}); // không có Keychain thì không có gì để xoá
}
