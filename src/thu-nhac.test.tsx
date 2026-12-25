import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { DefaultTheme, ThemeProvider } from 'expo-router';

import ThuNhacScreen from '@/app/thu-nhac';
import { completeReminder } from '@/reminders';

jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: async (key: string) => data.get(key) ?? null,
      setItem: async (key: string, value: string) => void data.set(key, value),
      removeItem: async (key: string) => void data.delete(key),
    },
  };
});

const { os } = Notifications as unknown as { os: { scheduled: any[] } };

async function start() {
  await render(
    <ThemeProvider value={DefaultTheme}>
      <ThuNhacScreen />
    </ThemeProvider>
  );
  await fireEvent.press(screen.getByText('Đặt nhắc'));
  await screen.findByText('✓ Hoàn thành');
  expect(os.scheduled).toHaveLength(10);
}

test('đặt nhắc rồi bấm Hoàn thành trong app thì không còn lần nhắc nào', async () => {
  await start();
  await fireEvent.press(screen.getByText('✓ Hoàn thành'));
  await screen.findByText('Đặt nhắc');
  expect(os.scheduled).toHaveLength(0);
});

test('bấm Hoàn thành trên thông báo thì màn hình cũng cập nhật', async () => {
  await start();
  await act(() => completeReminder('thu-nhac'));
  await screen.findByText('Đặt nhắc');
  expect(os.scheduled).toHaveLength(0);
});
