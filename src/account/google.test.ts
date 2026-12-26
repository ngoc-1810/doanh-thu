import { FIREBASE } from './config';
import { googleUrl, isGoogleReturn, readReturn } from './google';

const mockSaved = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockSaved.get(k) ?? null,
    getAllKeys: async () => [], setItem: async (k: string, v: string) => void mockSaved.set(k, v),
    removeItem: async (k: string) => void mockSaved.delete(k),
  },
}));
const back = (query: string) => `com.quanlycanhan.app:/oauthredirect?${query}`;

test('Google: chỉ nhận đường quay về của đúng lần đang chờ, và chỉ một lượt', async () => {
  const asked = new URL(await googleUrl()).searchParams;
  const state = asked.get('state')!;
  expect(asked.get('client_id')).toBe(FIREBASE.googleClientId);
  expect(asked.get('code_challenge')!.length).toBeGreaterThanOrEqual(43);
  expect(await readReturn(back('state=khac&code=4%2F0a'))).toBeNull(); // app khác gửi mã lạ vào
  expect(await readReturn(back(`state=${state}&code=4%2F0a&scope=email`))).toMatchObject({
    code: '4/0a', code_verifier: asked.get('code_challenge'),
  });
  expect(await readReturn(back(`state=${state}&code=4%2F0a`))).toBeNull();
});

test('Google: người dùng huỷ thì thôi; đường dẫn khác của app không bị nhầm', async () => {
  const state = new URL(await googleUrl()).searchParams.get('state');
  expect(await readReturn(back(`state=${state}&error=access_denied`))).toBeNull();
  expect(isGoogleReturn('quanly://lich')).toBe(false);
  expect(isGoogleReturn('/tai-khoan?mo=debts')).toBe(false);
});
