import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { listTasks, replaceTasks } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { useColors } from '../theme';
import { Card, Divider, Row, TextButton } from '../ui';
import { loadBackup, pickBackup, relinkTasks, saveBackup, type Backup } from './backup';
import { useFinance } from './FinanceContext';
import { applyRecurring, entriesOf, formatDate, formatVnd, toDateString, totalBalance, type FinanceData } from './model';

const IOS = Platform.OS === 'ios';
const UP_KEY = 'backup-up';
const DOWN_KEY = 'backup-down';

const timeText = (now: Date) =>
  `${formatDate(toDateString(now))} ${[now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':')}`;

/** Tải thu chi và lịch lên iCloud (Android: ra thư mục đã chọn), và tải bản cũ xuống khi đổi máy hoặc cài lại app. */
export function BackupCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [times, setTimes] = useState<Record<string, string | null>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ backup: Backup; now: Backup } | null>(null); // đã chọn, chờ xác nhận
  const [undo, setUndo] = useState<{ before: Backup; after: Backup } | null>(null);
  const current = async (): Promise<Backup> => ({ finance: data, tasks: await listTasks() });

  useEffect(() => {
    Promise.all([Storage.getItem(UP_KEY), Storage.getItem(DOWN_KEY)])
      .then(([up, down]) => setTimes({ [UP_KEY]: up, [DOWN_KEY]: down }))
      .catch(console.error); // chỉ là giờ của lần trước, không đọc được cũng không sao
  }, []);
  const remember = (key: string) => {
    const time = timeText(new Date());
    setTimes((t) => ({ ...t, [key]: time }));
    Storage.setItem(key, time).catch(console.error);
  };

  const upload = async () => {
    setMessage(null);
    try {
      if (!(await saveBackup(await current()))) return setMessage('Chưa tải lên, vì bảng chọn đã đóng. Hãy bấm lại.');
      remember(UP_KEY);
      setMessage('Đã tải lên.');
    } catch (e) {
      setMessage(`Chưa tải lên được. ${(e as Error).message}`);
    }
  };
  const download = async (read: () => Promise<Backup | null>) => {
    setMessage(null);
    try {
      const backup = await read();
      if (!backup) return setMessage('Chưa tải xuống, vì chưa chọn file nào. Dữ liệu trên máy không đổi.');
      setPicked({ backup, now: await current() });
    } catch (e) {
      setMessage(`Chưa tải xuống được. ${(e as Error).message}`);
    }
  };
  /** Lịch thay trước: hỏng ở bước này thì thu chi cũng chưa đổi gì. */
  const replace = async (next: Backup): Promise<Backup> => {
    const ids = next.tasks ? await replaceTasks(next.tasks) : new Map<number, number>();
    const finance = applyRecurring(relinkTasks(next.finance, ids), toDateString(new Date()));
    update(() => finance);
    syncReminders().catch(console.error); // tab Lịch sẽ báo nếu chưa đặt được lời nhắc
    return { finance, tasks: await listTasks() };
  };
  const confirm = async ({ backup, now }: NonNullable<typeof picked>) => {
    setPicked(null);
    try {
      setUndo({ before: now, after: await replace(backup) });
      remember(DOWN_KEY);
      setMessage('Đã thay bằng bản tải xuống.');
    } catch (e) {
      setMessage(`Chưa tải xuống được. ${(e as Error).message}`);
    }
  };
  // Chỉ hoàn tác khi chưa ghi gì thêm từ lúc tải xuống, để không làm mất phần vừa ghi.
  const undoDownload = async ({ before, after }: NonNullable<typeof undo>) => {
    setUndo(null);
    try {
      if (JSON.stringify(await listTasks()) !== JSON.stringify(after.tasks)) {
        return setMessage('Lịch đã đổi từ lúc tải xuống nên không hoàn tác nữa, để không mất phần vừa sửa.');
      }
      await replace(before);
      setMessage('Đã trả lại dữ liệu trước khi tải xuống.');
    } catch (e) {
      setMessage(`Chưa hoàn tác được. ${(e as Error).message}`);
    }
  };
  const describe = ({ finance, tasks }: Backup) =>
    [`${entriesOf(finance).length} khoản`, `tổng ${formatVnd(totalBalance(finance))}`, tasks && `${tasks.length} việc trong lịch`]
      .filter(Boolean)
      .join(', ');
  const text = { fontSize: 16, color: c.text };
  const note = { fontSize: 14, color: c.muted };

  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Row
          label="Tải lên"
          icon="cloud-upload"
          color="#1B6CB0"
          value={times[UP_KEY] ?? 'Chưa lần nào'}
          onPress={upload}
        />
        <Divider />
        <Row
          label="Tải xuống"
          icon="cloud-download"
          color="#1E7A3C"
          value={times[DOWN_KEY] ?? 'Chưa lần nào'}
          onPress={() => download(IOS ? pickBackup : loadBackup)}
        />
      </Card>
      {picked && (
        <Card>
          <View style={{ paddingVertical: 12, gap: 12 }}>
            <Text style={text}>
              Thay dữ liệu đang có ({describe(picked.now)}) bằng bản tải xuống ({describe(picked.backup)})?
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
              <TextButton danger label="Thay dữ liệu" onPress={() => confirm(picked)} />
              <TextButton label="Giữ dữ liệu cũ" onPress={() => setPicked(null)} />
            </View>
          </View>
        </Card>
      )}
      {message && <Text accessibilityLiveRegion="polite" style={[text, { paddingHorizontal: 4 }]}>{message}</Text>}
      {undo && undo.after.finance === data && !picked && (
        <View style={{ alignItems: 'center' }}>
          <TextButton label="Hoàn tác" onPress={() => undoDownload(undo)} />
        </View>
      )}
      <Text style={[note, { paddingHorizontal: 4 }]}>
        {IOS
          ? 'Tải lên: chọn Lưu vào Tệp, chọn iCloud Drive rồi bấm Lưu. Tải xuống: chọn file sao-luu có ngày mới nhất.'
          : 'Chọn nơi cất, app tự tạo thư mục Quanly ở đó.'}
        {' '}File gồm thu chi và lịch, không đặt mật khẩu nên hãy cất ở nơi riêng tư.
      </Text>
      {!IOS && (
        <View style={{ alignItems: 'center' }}>
          <TextButton label="Chọn file khác" onPress={() => download(pickBackup)} />
        </View>
      )}
    </View>
  );
}
