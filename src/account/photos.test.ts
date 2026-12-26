import { addTransaction, EMPTY_DATA } from '../finance/model';
import * as firebase from './firebase';
import { loadPhoto, syncPhotos } from './photos';

const mockSaved = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async (k: string) => mockSaved.get(k) ?? null, setItem: async (k: string, v: string) => void mockSaved.set(k, v) },
}));
jest.mock('./firebase');

const s = { uid: 'u', email: '', refreshToken: '' };
const save = jest.mocked(firebase.savePhoto);
const remove = jest.mocked(firebase.deletePhotos);
const withPhoto = (photo: string) =>
  addTransaction(EMPTY_DATA, { kind: 'expense', amount: 1_000, wallet: 'cash', categoryId: 'khac', note: '', date: '2026-12-25', photo });

test('mỗi ảnh chỉ gửi một lần; mất mạng thì lần sau gửi lại; bỏ ảnh thì xoá trên tài khoản', async () => {
  mockSaved.set('anh-a', 'AAA');
  save.mockRejectedValueOnce(new Error('mạng'));
  await expect(syncPhotos(s, withPhoto('a'))).rejects.toThrow('mạng');
  await syncPhotos(s, withPhoto('a'));
  await syncPhotos(s, withPhoto('a'));
  expect(save.mock.calls).toEqual([[s, 'a', 'AAA'], [s, 'a', 'AAA']]);
  expect(remove).not.toHaveBeenCalled();
  await syncPhotos(s, EMPTY_DATA);
  await syncPhotos(s, EMPTY_DATA);
  expect(remove.mock.calls).toEqual([[s, ['a']]]);
});

test('máy khác: không gửi đè ảnh trống, mở xem mới tải rồi giữ lại', async () => {
  save.mockClear();
  await syncPhotos(s, withPhoto('b'));
  expect(save).not.toHaveBeenCalled();
  expect(await loadPhoto(null, 'b')).toBeNull();
  jest.mocked(firebase.getPhoto).mockResolvedValueOnce('BBB');
  expect(await loadPhoto(s, 'b')).toBe('BBB');
  expect(await loadPhoto(null, 'b')).toBe('BBB');
});
