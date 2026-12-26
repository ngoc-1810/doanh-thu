import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { renderRouter } from 'expo-router/testing-library';

import RootLayout from '../app/_layout';
import TrangChuScreen from '../app/index';
import LichScreen from '../app/lich';
import { completeReminder } from '../reminders';
import { addDays, toDay } from './model';
import { reminderKey } from './plan';
import { addTask, deleteTask, listTasks } from './store';
import { syncReminders } from './sync';

jest.mock('../db', () => jest.requireActual('./testing/fake-db'));
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async (k: string) => (k === 'account' ? '{"uid":"u","email":"thu@gmail.com","refreshToken":"r"}' : null), getAllKeys: async () => [], setItem: async () => {}, getItemSync: () => null } }));

globalThis.fetch = jest.fn(async () => Promise.reject(new Error('mất mạng')));

type Request = { content: { data: { reminderKey?: string } } };
const { os } = Notifications as unknown as { os: { scheduled: Request[] } };
/** Lời nhắc việc còn chờ, không tính thông báo tổng kết thu chi. */
const pending = () => os.scheduled.filter((r) => r.content.data.reminderKey);

const empty = () => null;
const openApp = async (initialUrl: string) => {
  await renderRouter(
    { _layout: RootLayout, index: TrangChuScreen, lich: LichScreen, 'thu-chi': empty, 'tong-ket': empty, 'tai-khoan': empty },
    { initialUrl },
  );
  jest.useRealTimers(); // renderRouter bật đồng hồ giả, làm việc đọc dữ liệu bị treo
};

beforeEach(async () => {
  for (const t of await listTasks()) await deleteTask(t.id);
  await syncReminders();
});

// Bài này đứng đầu: key đã bấm Hoàn thành ở bài khác được phát lại và mở tab Lịch.
test('Trang chủ: hiện lịch đã hẹn, tích xong thì lưu, hết nhắc và tab Lịch thấy ngay', async () => {
  await addTask({ title: 'Uống sữa', day: toDay(new Date()), time: '23:59', repeat: 'none' });
  await openApp('/');
  expect(screen).toHavePathname('/');
  // Thanh tab iPhone nạp sẵn mọi tab: ô đầu của tab Lịch, ô sau của Trang chủ.
  const boxes = () => screen.getAllByRole('checkbox', { name: 'Hoàn thành: Uống sữa' });
  await waitFor(() => expect(boxes()).toHaveLength(2));
  await fireEvent.press(boxes()[1]);
  await waitFor(async () => expect((await listTasks())[0].doneDays).toHaveLength(1));
  await waitFor(() => expect(pending()).toEqual([]));

  await fireEvent.press(screen.getByText('Xem lịch'));
  await waitFor(() => expect(screen).toHavePathname('/lich'));
  await waitFor(() => expect(boxes()[0]).toBeChecked());
});

test('tích trên màn hình và bấm "Hoàn thành" trên thông báo đều lưu lại', async () => {
  const day = toDay(new Date());
  await addTask({ title: 'Uống sữa', day, time: '23:59', repeat: 'none' });
  const [t] = await listTasks();
  await openApp('/lich');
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
  const yesterday = addDays(toDay(new Date()), -1);
  await addTask({ title: 'Nộp báo cáo', day: yesterday, time: '09:00', repeat: 'none' });
  await syncReminders();
  expect(pending()).not.toEqual([]);
  const [t] = await listTasks();

  await completeReminder(reminderKey(t.id, yesterday)); // xảy ra trước khi màn hình kịp hiện
  await openApp('/'); // app luôn mở ở Trang chủ, tab Lịch chạy ngầm

  await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Hoàn thành: Nộp báo cáo' })).toBeChecked());
  expect(screen.getByText('Hôm qua')).toBeTruthy();
  await waitFor(() => expect(screen).toHavePathname('/lich'));
  await waitFor(() => expect(pending()).toEqual([]));
});
