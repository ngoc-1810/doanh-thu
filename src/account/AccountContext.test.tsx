import { act, render, screen, waitFor } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { FinanceProvider, useFinance } from '../finance/FinanceContext';
import { EMPTY_DATA } from '../finance/model';
import { AccountProvider, useAccount } from './AccountContext';
import { googleUrl } from './google';

const mockSaved = new Map<string, string>();
let mockFull = ''; // khoá không ghi được, như khi máy đầy bộ nhớ
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockSaved.get(k) ?? null,
    getAllKeys: async () => [], setItem: async (k: string, v: string) => {
      if (k === mockFull) throw new Error('đầy');
      mockSaved.set(k, v);
    },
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
  await waitFor(() => expect(screen.getByText('thu@gmail.com | Thử | đã lưu')).toBeTruthy(), { timeout: 8_000 });
  expect(commits.find((x) => x.includes('info/profile'))).toContain('https://anh/a=s256-c');
  expect(commits.some((x) => x.includes('users/u1/data/0'))).toBe(true);
  await view.unmount();

  await render(<Page />, { wrapper: ({ children }) => <FinanceProvider><AccountProvider>{children}</AccountProvider></FinanceProvider> });
  await waitFor(() => expect(screen.getByText('thu@gmail.com | Thử | đã lưu')).toBeTruthy());
}, 20_000);

test('máy chưa ghi được dữ liệu thì không ghi mốc đồng bộ, để lần sau không tưởng là người dùng đã xoá', async () => {
  const synced = mockSaved.get('account-sync');
  mockFull = 'finance';
  globalThis.fetch = jest.fn(async (url: string) => {
    if (url.endsWith(':commit')) return { status: 200, json: async () => ({ writeResults: [{ updateTime: 'T2' }] }) };
    if (url.includes('accounts:lookup')) return { status: 200, json: async () => ({ users: [{ localId: 'u1' }] }) };
    return { status: 404, json: async () => ({ error: { status: 'NOT_FOUND' } }) };
  }) as never;
  let change: ReturnType<typeof useFinance>['update'];
  function Change() {
    const finance = useFinance();
    useEffect(() => {
      change = finance.update;
    });
    return <Text>{finance.data ? 'xong' : ''}</Text>;
  }
  await render(<><Page /><Change /></>, { wrapper: ({ children }) => <FinanceProvider><AccountProvider>{children}</AccountProvider></FinanceProvider> });
  await screen.findByText('xong');
  await act(async () => change((d) => ({ ...d, monthStart: 9 })));
  await waitFor(() => expect(screen.getByText(/Chưa lưu được thay đổi vào máy/)).toBeTruthy(), { timeout: 8_000 });
  expect(mockSaved.get('account-sync')).toBe(synced);
}, 20_000);

test('chọn sao lưu mỗi 3 ngày: chưa tới ngày thì chỉ giữ trong máy, chọn lại ngay thì lưu liền', async () => {
  mockFull = '';
  const synced = JSON.parse(mockSaved.get('account-sync')!);
  mockSaved.set('account-sync', JSON.stringify({ ...synced, savedAt: new Date().toISOString() }));
  mockSaved.set('finance', JSON.stringify({ ...EMPTY_DATA, backupEvery: 3 }));
  let commits = 0;
  globalThis.fetch = jest.fn(async (url: string) => {
    if (url.endsWith(':commit')) {
      commits++;
      return { status: 200, json: async () => ({ writeResults: [{ updateTime: 'T9' }] }) };
    }
    if (url.includes('accounts:lookup')) return { status: 200, json: async () => ({ users: [{ localId: 'u1' }] }) };
    return { status: 404, json: async () => ({ error: { status: 'NOT_FOUND' } }) };
  }) as never;
  let change: ReturnType<typeof useFinance>['update'];
  function Change() {
    const finance = useFinance();
    useEffect(() => {
      change = finance.update;
    });
    return <Text>{finance.data ? 'xong' : ''}</Text>;
  }
  await render(<><Page /><Change /></>, { wrapper: ({ children }) => <FinanceProvider><AccountProvider>{children}</AccountProvider></FinanceProvider> });
  await screen.findByText('xong');
  await act(async () => change((d) => ({ ...d, monthStart: 5 })));
  await act(() => new Promise((done) => setTimeout(done, 2_500)));
  expect(commits).toBe(0);
  await act(async () => change((d) => ({ ...d, backupEvery: undefined })));
  await waitFor(() => expect(commits).toBeGreaterThan(0), { timeout: 8_000 });
}, 20_000);
