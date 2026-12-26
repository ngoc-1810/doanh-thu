import * as SecureStore from 'expo-secure-store';

import { clearSession, loadSession, saveSession } from './session';

const mockSaved = new Map<string, string>();
const mockChain = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockSaved.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockSaved.set(k, v),
    removeItem: async (k: string) => void mockSaved.delete(k),
  },
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockChain.get(k) ?? null,
  setItemAsync: jest.fn(async (k: string, v: string) => void mockChain.set(k, v)),
  deleteItemAsync: async (k: string) => void mockChain.delete(k),
}));

const session = { uid: 'u', email: 'thu@gmail.com', refreshToken: 'ma-bi-mat' };
beforeEach(() => {
  mockSaved.clear();
  mockChain.clear();
});

test('đang đăng nhập ở bản cũ thì chuyển sang Keychain, kho thường không còn mã', async () => {
  mockSaved.set('account', JSON.stringify(session));
  expect(await loadSession()).toEqual(session);
  expect(mockSaved.get('account')).not.toContain('ma-bi-mat');
  expect(await loadSession()).toEqual(session);
});

test('đăng xuất thì xoá cả hai chỗ', async () => {
  await saveSession(session);
  await clearSession();
  expect([mockSaved.size, mockChain.size]).toEqual([0, 0]);
});

test('cài mới mà Keychain còn mã cũ thì vẫn phải đăng nhập', async () => {
  mockChain.set('account', JSON.stringify(session));
  expect(await loadSession()).toBeNull();
});

test('không dùng được Keychain thì vẫn giữ được đăng nhập', async () => {
  jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('không có quyền'));
  await saveSession(session);
  expect(await loadSession()).toEqual(session);
});
