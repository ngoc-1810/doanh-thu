import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { authenticateAsync, getEnrolledLevelAsync } from 'expo-local-authentication';
import Storage from 'expo-sqlite/kv-store';
import { AppState, Text } from 'react-native';

import { LockCard } from './LockCard';
import { LockProvider } from './lock';
import { Screen } from './ui';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), setItem: jest.fn(async () => {}) },
}));
jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0 }, authenticateAsync: jest.fn(), getEnrolledLevelAsync: jest.fn(),
}));

const answer = (success: boolean) => (authenticateAsync as jest.Mock).mockResolvedValue({ success });
let appState: (state: string) => void;

const open = async (saved: string | null, level = 3) => {
  (Storage.getItem as jest.Mock).mockResolvedValue(saved);
  (getEnrolledLevelAsync as jest.Mock).mockResolvedValue(level);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener as typeof appState;
    return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
  });
  await render(<LockProvider><Screen><Text>Số dư</Text><LockCard /></Screen></LockProvider>);
};

afterEach(() => jest.restoreAllMocks());

test('đang khóa thì không hiện nội dung cho tới khi xác nhận được', async () => {
  answer(false);
  await open('1');
  await screen.findByText('Mở khóa');
  expect(screen.queryByText('Số dư')).toBeNull();
  answer(true);
  await fireEvent.press(screen.getByText('Mở khóa'));
  expect(await screen.findByText('Số dư')).toBeTruthy();
});

test('rời app quá 1 phút thì khóa lại, rời ngắn thì không', async () => {
  answer(true);
  await open('1');
  await screen.findByText('Số dư');
  answer(false);
  const now = jest.spyOn(Date, 'now');
  const away = (ms: number) =>
    act(async () => {
      now.mockReturnValue(1_000_000);
      appState('background');
      now.mockReturnValue(1_000_000 + ms);
      appState('active');
    });
  await away(30_000);
  expect(screen.getByText('Số dư')).toBeTruthy();
  await away(61_000);
  expect(screen.queryByText('Số dư')).toBeNull();
});

test('điện thoại đã bỏ mật mã thì không nhốt người dùng, và không cho bật khóa', async () => {
  await open('1', 0);
  expect(await screen.findByText('Số dư')).toBeTruthy();
  await fireEvent(screen.getByLabelText('Khóa app'), 'valueChange', true);
  await waitFor(() => expect(screen.getByText(/Hãy đặt mật mã/)).toBeTruthy());
});
