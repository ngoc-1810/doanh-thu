import * as Notifications from 'expo-notifications';

import { EMPTY_DATA } from '../finance/model';
import { syncReminders } from './schedule';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(),
  getAllScheduledNotificationsAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
}));

const mocked = jest.mocked(Notifications);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 25, 9) });
  jest.clearAllMocks();
  mocked.getAllScheduledNotificationsAsync.mockResolvedValue([
    { identifier: 'summary-week-2026-12-14' },
    { identifier: 'lich-1' },
  ] as Notifications.NotificationRequest[]);
});
afterEach(() => jest.useRealTimers());

const permission = (granted: boolean) =>
  mocked.getPermissionsAsync.mockResolvedValue({
    granted,
  } as Notifications.NotificationPermissionsStatus);

test('chỉ hủy thông báo tổng kết cũ, giữ nguyên lời nhắc lịch', async () => {
  permission(true);
  await syncReminders(EMPTY_DATA);
  expect(mocked.cancelScheduledNotificationAsync.mock.calls).toEqual([['summary-week-2026-12-14']]);
});

test('thông báo cuối tháng mở đúng màn hình của tháng đó', async () => {
  permission(true);
  await syncReminders(EMPTY_DATA);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledTimes(7);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(
    expect.objectContaining({
      identifier: 'summary-month-2026-12-01',
      content: expect.objectContaining({ data: { url: '/tong-ket?kind=month&date=2026-12-01' } }),
      trigger: expect.objectContaining({ date: new Date(2026, 11, 31, 20) }),
    }),
  );
});

test('chưa có quyền thông báo thì không đặt gì', async () => {
  permission(false);
  await syncReminders(EMPTY_DATA);
  expect(mocked.scheduleNotificationAsync).not.toHaveBeenCalled();
});

test('đặt lỗi giữa chừng thì chưa hủy thông báo nào đang có', async () => {
  permission(true);
  mocked.scheduleNotificationAsync.mockRejectedValueOnce(new Error('lỗi hệ điều hành'));
  await expect(syncReminders(EMPTY_DATA)).rejects.toThrow('lỗi hệ điều hành');
  expect(mocked.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
});

test('nhắc 9 giờ sáng ngày hẹn trả nợ, gần hạn nhất trước, bỏ người quá hạn', async () => {
  permission(true);
  const debt = (person: string, due?: string) => ({
    id: person, type: 'lend' as const, person, amount: 50_000, wallet: 'cash', note: '', date: '2026-12-01', due,
  });
  await syncReminders({ ...EMPTY_DATA, debts: [
    debt('Xa', '2027-05-01'), debt('Lan', '2027-01-02'), debt('Cũ', '2026-12-24'), debt('Không hẹn'),
    debt('Nam', '2026-12-26'), debt('Hoa', '2027-02-01'),
  ] });
  const debts = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r).filter((r) => r.identifier!.includes('debt'));
  expect(debts.map((r) => r.identifier)).toEqual(['summary-debt-nam', 'summary-debt-lan', 'summary-debt-hoa', 'summary-debt-xa']);
  expect(debts[0]).toMatchObject({
    content: { title: 'Hôm nay Nam hẹn trả bạn', body: 'Còn 50.000 đ.', data: { url: '/tai-khoan?mo=debts' } },
    trigger: { date: new Date(2026, 11, 26, 9) },
  });
});

test('nhắc cả nợ ghi trong sổ đang cất, nói rõ sổ nào, hai sổ trùng tên người vẫn đủ hai lời nhắc', async () => {
  permission(true);
  const lan = { id: 'a', type: 'lend' as const, person: 'Lan', amount: 50_000, wallet: 'cash', note: '', date: '2026-12-01', due: '2027-01-02' };
  await syncReminders({
    ...EMPTY_DATA, debts: [lan], bookId: 'quan', bookName: 'Quán',
    books: [{ id: 'main', name: 'Sổ chính', data: { ...EMPTY_DATA, debts: [{ ...lan, amount: 9_000 }] } }],
  });
  const debts = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r).filter((r) => r.identifier!.includes('debt'));
  expect(debts.map((r) => [r.identifier, r.content.body, r.content.data!.url])).toEqual([
    ['summary-debt-quan-lan', 'Còn 50.000 đ. Ghi trong sổ Quán.', '/tai-khoan?mo=debts&so=quan'],
    ['summary-debt-lan', 'Còn 9.000 đ. Ghi trong sổ Sổ chính.', '/tai-khoan?mo=debts&so=main'],
  ]);
});

test('đang che số tiền thì thông báo ở màn hình khoá cũng không hiện số', async () => {
  permission(true);
  const lan = { id: 'a', type: 'lend' as const, person: 'Lan', amount: 50_000, wallet: 'cash', note: '', date: '2026-12-01', due: '2027-01-02' };
  await syncReminders({ ...EMPTY_DATA, hideMoney: true, debts: [lan] });
  const bodies = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r.content.body);
  expect(bodies).toContain('Còn ••••••.');
  expect(bodies.join()).not.toMatch(/\d/);
});
