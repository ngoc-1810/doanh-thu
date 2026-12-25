import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { DefaultTheme, router, ThemeProvider } from 'expo-router';

import LichScreen from '../app/index';
import { completeReminder } from '../reminders';
import { addDays, toDay } from './model';
import { reminderKey } from './plan';
import { addTask, deleteTask, listTasks } from './store';
import { syncReminders } from './sync';

jest.mock('../db', () => jest.requireActual('./testing/fake-db'));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider value={DefaultTheme}>{children}</ThemeProvider>
);
const navigate = jest.spyOn(router, 'navigate').mockImplementation(() => {});

beforeEach(async () => {
  navigate.mockClear();
  for (const t of await listTasks()) await deleteTask(t.id);
  await syncReminders();
});

test('tích trên màn hình và bấm "Hoàn thành" trên thông báo đều lưu lại', async () => {
  const day = toDay(new Date());
  await addTask({ title: 'Uống sữa', day, time: '23:59', repeat: 'none' });
  const [t] = await listTasks();
  await render(<LichScreen />, { wrapper });
  const box = await screen.findByRole('checkbox', { name: 'Hoàn thành: Uống sữa' });

  await fireEvent.press(box);
  await waitFor(async () => expect((await listTasks())[0].doneDays).toEqual([day]));
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
  await fireEvent.press(screen.getByRole('checkbox'));
  await waitFor(() => expect(screen.getByRole('checkbox')).not.toBeChecked());

  await act(() => completeReminder(reminderKey(t.id, day)));
  await waitFor(() => expect(screen.getByRole('checkbox')).toBeChecked());
  expect((await listTasks())[0].doneDays).toEqual([day]);
});

test('app đã tắt hẳn, bấm "Hoàn thành" mở app: việc được tích, hết nhắc, mở đúng ngày của việc', async () => {
  const { os } = Notifications as unknown as { os: { scheduled: unknown[] } };
  const yesterday = addDays(toDay(new Date()), -1);
  await addTask({ title: 'Nộp báo cáo', day: yesterday, time: '09:00', repeat: 'none' });
  await syncReminders();
  expect(os.scheduled.length).toBeGreaterThan(0);
  const [t] = await listTasks();

  await completeReminder(reminderKey(t.id, yesterday)); // xảy ra trước khi màn hình kịp hiện
  await render(<LichScreen />, { wrapper });

  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Hoàn thành: Nộp báo cáo' })).toBeChecked());
  expect(screen.getByText('Hôm qua')).toBeTruthy();
  expect(navigate).toHaveBeenCalledWith('/');
  await waitFor(() => expect(os.scheduled).toEqual([]));
});
