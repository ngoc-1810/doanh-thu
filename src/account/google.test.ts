import { FIREBASE } from './config';
import { googleUrl, isGoogleReturn, readReturn } from './google';
import { sha256 } from './sha256';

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
  expect(asked.get('code_challenge_method')).toBe('S256');
  expect(await readReturn(back('state=khac&code=4%2F0a'))).toBeNull(); // app khác gửi mã lạ vào
  const back1 = (await readReturn(back(`state=${state}&code=4%2F0a&scope=email`))) as { sheet: boolean; exchange: { code: string; code_verifier: string } };
  expect(back1).toMatchObject({ sheet: false, exchange: { code: '4/0a' } });
  // Mã bí mật không nằm trên đường dẫn gửi đi, máy chủ chỉ nhận dấu của nó.
  expect(sha256(back1.exchange.code_verifier)).toBe(asked.get('code_challenge'));
  expect([...asked.values()]).not.toContain(back1.exchange.code_verifier);
  expect(await readReturn(back(`state=${state}&code=4%2F0a`))).toBeNull();
});

test('Google: người dùng huỷ thì thôi; đường dẫn khác của app không bị nhầm', async () => {
  const state = new URL(await googleUrl()).searchParams.get('state');
  expect(await readReturn(back(`state=${state}&error=access_denied`))).toBeNull();
  expect(isGoogleReturn('quanly://lich')).toBe(false);
  expect(isGoogleReturn('/tai-khoan?mo=debts')).toBe(false);
});

test('Google Trang tính: chỉ xin quyền với file do app tạo, quay về không bị nhầm là đăng nhập', async () => {
  const asked = new URL(await googleUrl(true)).searchParams;
  expect(asked.get('scope')).toBe('https://www.googleapis.com/auth/drive.file');
  expect(await readReturn(back(`state=${asked.get('state')}&code=x`))).toMatchObject({ sheet: true });
});
