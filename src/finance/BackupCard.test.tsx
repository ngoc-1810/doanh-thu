import { fireEvent, render, screen } from '@testing-library/react-native';
import { Directory, File } from 'expo-file-system';
import { Platform, Share } from 'react-native';

import { BackupCard } from './BackupCard';
import { loadBackup, relinkTasks, saveBackup } from './backup';
import { addTask, listTasks, replaceTasks, saveDone } from '../schedule/store';
import { FinanceProvider, useFinance } from './FinanceContext';
import { EMPTY_DATA, formatVnd, parseSaved, totalBalance } from './model';

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('../db', () => jest.requireActual('../schedule/testing/fake-db'));
jest.mock('../schedule/sync', () => ({ syncReminders: jest.fn(async () => true) }));
jest.mock('expo-file-system', () => {
  function File(this: Record<string, unknown>, ...parts: string[]) {
    let content = '';
    this.uri = parts.join('');
    this.create = () => {};
    this.write = async (text: string) => { content = text; };
    this.text = async () => content;
  }
  File.pickFileAsync = jest.fn();
  function Directory(this: Record<string, unknown>, uri: string) {
    const items: unknown[] = [];
    const push = (x: unknown) => { items.push(x); return x; };
    this.uri = uri;
    this.list = () => items;
    this.createFile = (name: string) => push(Reflect.construct(File, [`${uri}${name}`]));
    this.createDirectory = (name: string) => push(Reflect.construct(Directory, [`${uri}${name}/`]));
  }
  Directory.pickDirectoryAsync = jest.fn();
  return { File, Directory, Paths: { cache: 'file:///cache/' } };
});

const { Text } = jest.requireActual('react-native');
function Page() {
  const { data } = useFinance();
  return data && <><Text>{`Tổng ${formatVnd(totalBalance(data))}`}</Text><BackupCard data={data} /></>;
}
const pickFile = (text: string) =>
  jest.mocked(File.pickFileAsync).mockResolvedValueOnce({ canceled: false, result: { text: async () => text } } as never);

const task = { title: 'Uống sữa', day: '2026-12-25', time: '09:00', repeat: 'daily' as const };
const withCash = (cash: number) => ({ ...EMPTY_DATA, openingBalances: { cash, account: 0 } });

test('khôi phục thay cả thu chi và lịch khi đã xác nhận, hoàn tác được, file hỏng thì không đổi gì', async () => {
  await addTask(task);
  await saveDone((await listTasks())[0].id, '2026-12-25', true);
  const titles = async () => (await listTasks()).map((t) => [t.title, t.doneDays]);
  const old = [['Uống sữa', ['2026-12-25']]];
  await render(<Page />, { wrapper: FinanceProvider });
  await screen.findByText('Tổng 0 đ');

  for (const bad of ['{"version":2}', JSON.stringify({ finance: EMPTY_DATA, tasks: [{ ...task, time: '99' }] })]) {
    pickFile(bad);
    await fireEvent.press(screen.getByText('Tải xuống'));
    expect(await screen.findByText(/không phải file sao lưu/)).toBeTruthy();
  }

  const tasks = [{ ...task, id: 7, title: 'Tập', doneDays: ['2026-12-26', '2026-12-27'] }, { ...task, id: 8, title: 'Đọc', doneDays: [] }];
  pickFile(JSON.stringify({ finance: withCash(700_000), tasks }));
  await fireEvent.press(screen.getByText('Tải xuống'));
  await screen.findByText(/đang có \(0 khoản, tổng 0 đ, 1 việc trong lịch\)/);
  expect(await titles()).toEqual(old);
  await fireEvent.press(screen.getByText('Thay dữ liệu'));
  expect(await screen.findByText('Tổng 700.000 đ')).toBeTruthy();
  expect(await titles()).toEqual([['Tập', ['2026-12-26', '2026-12-27']], ['Đọc', []]]);

  await fireEvent.press(await screen.findByText('Hoàn tác'));
  expect(await screen.findByText('Tổng 0 đ')).toBeTruthy();
  expect(await titles()).toEqual(old);
  expect(screen.queryByText('Hoàn tác')).toBeNull();
});

test('iPhone: sao lưu qua bảng chia sẻ, đóng bảng hay không chọn được file đều có báo', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValueOnce({ action: Share.dismissedAction, activityType: undefined });
  await render(<Page />, { wrapper: FinanceProvider });
  await fireEvent.press(await screen.findByText('Tải lên'));
  expect(await screen.findByText(/^Chưa tải lên/)).toBeTruthy();
  share.mockResolvedValueOnce({ action: Share.sharedAction, activityType: undefined });
  await fireEvent.press(screen.getByText('Tải lên'));
  expect(await screen.findByText('Đã tải lên.')).toBeTruthy();
  expect(share.mock.calls[1][0]).toEqual({ url: expect.stringMatching(/^file:\/\/\/cache\/sao-luu-[\d-]+\.json$/) });
  jest.mocked(File.pickFileAsync).mockResolvedValueOnce({ canceled: true, result: null } as never);
  await fireEvent.press(screen.getByText('Tải xuống'));
  expect(await screen.findByText(/^Chưa tải xuống/)).toBeTruthy();
  expect(Directory.pickDirectoryAsync).not.toHaveBeenCalled();
});

test('Android: sao lưu tự tạo thư mục Quanly một lần, khôi phục lấy bản mới nhất, chỉ hỏi nơi cất một lần', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const pick = jest.mocked(Directory.pickDirectoryAsync);
  pick.mockRejectedValueOnce({ code: 'ERR_FILE_PICKING_CANCELLED' });
  expect(await saveBackup({ finance: EMPTY_DATA })).toBe(false);

  const drive = new Directory('file:///icloud/');
  pick.mockResolvedValue(drive);
  await expect(loadBackup()).rejects.toThrow('chưa có bản sao lưu');
  await saveBackup({ finance: withCash(2), tasks: [] }, new Date(2026, 11, 25, 9, 5, 7));
  await saveBackup({ finance: withCash(1), tasks: [] }, new Date(2026, 11, 25, 9, 5, 6));
  expect((await loadBackup())?.finance.openingBalances.cash).toBe(2);
  expect(pick).toHaveBeenCalledTimes(3);

  expect(drive.list().map((x) => x.uri)).toEqual(['file:///icloud/Quanly/']);
  const [folder] = drive.list() as Directory[];
  expect(folder.list()[0].uri).toBe('file:///icloud/Quanly/sao-luu-2026-12-25-090507.json');
});

test('tải xuống thì chỗ trong chuyến đi trỏ đúng việc trong lịch, việc không còn thì bỏ', async () => {
  const place = { type: 'eat' as const, name: 'Lẩu', place: '', date: '2027-01-02', time: '19:00', cost: 0 };
  const finance = { ...EMPTY_DATA, events: [{ id: 'dl', name: 'Đà Lạt', plan: [{ ...place, id: 'a', taskId: 8 }, { ...place, id: 'b', taskId: 99 }, { ...place, id: 'c' }] }] };
  const ids = await replaceTasks([{ ...task, id: 7, doneDays: [] }, { ...task, id: 8, title: 'Lẩu', doneDays: ['2027-01-02'] }]);
  const linked = relinkTasks(finance, ids);
  const lau = (await listTasks()).find((t) => t.title === 'Lẩu')!;
  expect(lau.doneDays).toEqual(['2027-01-02']);
  expect(linked.events![0].plan!.map((x) => x.taskId)).toEqual([lau.id, undefined, undefined]);
  expect(parseSaved(JSON.stringify(linked)).events![0].plan).toHaveLength(3);
});
