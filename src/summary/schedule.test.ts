import * as Notifications from 'expo-notifications';

import { EMPTY_DATA } from '../finance/model';
import { syncReminders } from './schedule';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: {},
  setNotificationCategoryAsync: jest.fn(),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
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
  expect(debts.map((r) => r.identifier)).toEqual(['summary-due-debt-nam', 'summary-due-debt-lan', 'summary-due-debt-hoa', 'summary-due-debt-xa']);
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
    ['summary-due-debt-quan-lan', 'Còn 50.000 đ. Ghi trong sổ Quán.', '/tai-khoan?mo=debts&so=quan'],
    ['summary-due-debt-lan', 'Còn 9.000 đ. Ghi trong sổ Sổ chính.', '/tai-khoan?mo=debts&so=main'],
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

test('mọi thứ có ngày hẹn đều báo 9 giờ sáng ngày đó: khoản tự ghi, hoá đơn, mục tiêu, chốt sao kê, trả thẻ, chuyến đi', async () => {
  permission(true);
  const fixed = { kind: 'expense' as const, amount: 100_000, wallet: 'cash', categoryId: 'khac', day: 1, next: '2027-01-01' };
  await syncReminders({
    ...EMPTY_DATA,
    banks: [{ id: 'quy', name: 'Quỹ xe', goal: 500_000, goalDate: '2027-01-04' }, { id: 'the', name: 'VIB', limit: 9_000_000, payDay: 15, closeDay: 31 }],
    openingBalances: { cash: 0, quy: 200_000, the: -70_000 },
    recurring: [{ ...fixed, id: 'r', note: 'Netflix' }, { ...fixed, id: 'l', note: 'Lương', kind: 'income', categoryId: null, next: '2027-01-02' }, { ...fixed, id: 'd', note: 'Tiền điện', bill: true, next: '2027-01-03' }],
    events: [
      { id: 'dl', name: 'Đà Lạt', plan: [{ id: 'p', type: 'go', name: 'Xe', place: '', date: '2027-01-05', time: '07:00', cost: 0 }] },
      { id: 'cu', name: 'Huế', ended: true, plan: [{ id: 'q', type: 'go', name: 'Xe', place: '', date: '2027-01-06', time: '07:00', cost: 0 }] },
    ],
  });
  const due = mocked.scheduleNotificationAsync.mock.calls.map(([r]) => r).filter((r) => r.identifier!.includes('due'));
  expect(due.map((r) => [(r.trigger as { date: Date }).date.getDate(), r.content.title, r.content.body])).toEqual([
    [31, 'Hôm nay chốt sao kê thẻ VIB', 'Đang nợ 70.000 đ.'],
    [1, 'Hôm nay tới ngày Netflix', 'App tự ghi chi 100.000 đ.'],
    [2, 'Hôm nay tới ngày Lương', 'App tự ghi thu 100.000 đ.'],
    [3, 'Hôm nay tới hạn Tiền điện', 'Lần trước 100.000 đ.'],
    [4, 'Hôm nay tới hạn mục tiêu Quỹ xe', 'Còn thiếu 300.000 đ.'],
    [4, 'Ngày mai đi Đà Lạt', '07:00 Xe'],
    [5, 'Hôm nay đi Đà Lạt', '07:00 Xe'],
    [15, 'Hôm nay trả nợ thẻ VIB', 'Còn 70.000 đ.'],
  ]);
  expect(due.every((r) => (r.trigger as { date: Date }).date.getHours() === 9)).toBe(true);
});

test('chưa có quyền mà có ngày hẹn thì hỏi quyền rồi đặt', async () => {
  permission(false);
  await syncReminders({ ...EMPTY_DATA, debts: [{ id: 'a', type: 'borrow', person: 'Lan', amount: 5, wallet: 'cash', note: '', date: '2026-12-01', due: '2027-01-02' }] });
  expect(mocked.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ content: expect.objectContaining({ title: 'Hôm nay bạn hẹn trả Lan' }) }));
});
