import { render, screen, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { Text } from 'react-native';

import { FinanceProvider } from '../finance/FinanceContext';
import { AccountProvider, useAccount } from './AccountContext';
import { googleUrl } from './google';

const mockSaved = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockSaved.get(k) ?? null,
    getAllKeys: async () => [], setItem: async (k: string, v: string) => void mockSaved.set(k, v),
    removeItem: async (k: string) => void mockSaved.delete(k),
  },
}));
jest.mock('../db', () => jest.requireActual('../schedule/testing/fake-db'));
jest.mock('../schedule/sync', () => ({ syncReminders: jest.fn(async () => true) }));
jest.mock('expo-linking', () => ({ getInitialURL: jest.fn(async () => null), addEventListener: jest.fn(() => ({ remove: () => {} })), openURL: jest.fn() }));

function Page() {
  const { session, profile, savedAt, error } = useAccount();
  return <Text>{[session?.email ?? 'chưa vào', profile?.name, savedAt && 'đã lưu', error].filter(Boolean).join(' | ')}</Text>;
}

test('từ Google quay về, kể cả khi iPhone đã đóng app: đăng nhập, ghi tên, lưu dữ liệu, mở lại vẫn nhớ', async () => {
  const state = new URL(await googleUrl()).searchParams.get('state');
  jest.mocked(Linking.getInitialURL).mockResolvedValueOnce(`com.quanlycanhan.app:/oauthredirect?state=${state}&code=abc`);
  const commits: string[] = [];
  globalThis.fetch = jest.fn(async (url: string, { body }: { body?: string }) => {
    const reply = (status: number, json: object) => ({ status, json: async () => json });
    if (url.includes('oauth2')) return reply(200, { id_token: 'cua-google' });
    if (url.includes('signInWithIdp')) {
      return reply(200, { localId: 'u1', email: 'thu@gmail.com', displayName: 'Thử', photoUrl: 'https://anh/a=s96-c', idToken: 't', refreshToken: 'r', expiresIn: '3600' });
    }
    if (url.endsWith(':commit')) {
      commits.push(body!);
      return reply(200, { writeResults: [{ updateTime: 'T1' }] });
    }
    return reply(404, { error: { status: 'NOT_FOUND' } });
  }) as never;

  const view = await render(<Page />, { wrapper: ({ children }) => <FinanceProvider><AccountProvider>{children}</AccountProvider></FinanceProvider> });
  await waitFor(() => expect(screen.getByText('thu@gmail.com | Thử | đã lưu')).toBeTruthy(), { timeout: 8_000 }); // app gộp thay đổi 3 giây rồi mới lưu
  expect(commits.find((x) => x.includes('info/profile'))).toContain('https://anh/a=s256-c');
  expect(commits.some((x) => x.includes('users/u1/data/0'))).toBe(true);
  await view.unmount();

  await render(<Page />, { wrapper: ({ children }) => <FinanceProvider><AccountProvider>{children}</AccountProvider></FinanceProvider> });
  await waitFor(() => expect(screen.getByText('thu@gmail.com | Thử | đã lưu')).toBeTruthy());
}, 20_000);
