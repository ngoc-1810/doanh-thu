import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { listTasks, replaceTasks } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { useColors } from '../theme';
import { Button, Card, SectionTitle, TextButton } from '../ui';
import { loadBackup, pickBackup, saveBackup, type Backup } from './backup';
import { useFinance } from './FinanceContext';
import { applyRecurring, entriesOf, formatVnd, toDateString, totalBalance, type FinanceData } from './model';

/** Lưu thu chi và lịch ra file, và khôi phục từ file đó khi đổi máy hoặc cài lại app. */
export function BackupCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [message, setMessage] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ backup: Backup; now: Backup } | null>(null); // đã chọn, chờ xác nhận
  const [undo, setUndo] = useState<{ before: Backup; after: Backup } | null>(null);
  const current = async (): Promise<Backup> => ({ finance: data, tasks: await listTasks() });

  const backup = async () => {
    setMessage(null);
    try {
      setMessage(
        (await saveBackup(await current()))
          ? 'Đã sao lưu.'
          : 'Chưa sao lưu, vì bảng chọn đã đóng hoặc điện thoại không cho lưu ở nơi đó. Hãy bấm Sao lưu lại.',
      );
    } catch (e) {
      setMessage(`Chưa sao lưu được. Hãy bấm lại rồi chọn nơi khác. ${(e as Error).message}`);
    }
  };
  const restore = async (read: () => Promise<Backup | null>) => {
    setMessage(null);
    try {
      const backup = await read();
      if (!backup) return setMessage('Chưa khôi phục, vì chưa chọn được file nào. Dữ liệu trên máy không đổi.');
      setPicked({ backup, now: await current() });
    } catch (e) {
      setMessage(`Chưa khôi phục được. ${(e as Error).message}`);
    }
  };
  /** Lịch thay trước: hỏng ở bước này thì thu chi cũng chưa đổi gì. */
  const replace = async (next: Backup): Promise<Backup> => {
    if (next.tasks) await replaceTasks(next.tasks);
    const finance = applyRecurring(next.finance, toDateString(new Date()));
    update(() => finance);
    syncReminders().catch(console.error); // tab Lịch sẽ báo nếu chưa đặt được lời nhắc
    return { finance, tasks: await listTasks() };
  };
  const confirm = async ({ backup, now }: NonNullable<typeof picked>) => {
    setPicked(null);
    try {
      setUndo({ before: now, after: await replace(backup) });
      setMessage('Đã khôi phục.');
    } catch (e) {
      setMessage(`Chưa khôi phục được. ${(e as Error).message}`);
    }
  };
  // Chỉ hoàn tác khi chưa ghi gì thêm từ lúc khôi phục, để không làm mất phần vừa ghi.
  const undoRestore = async ({ before, after }: NonNullable<typeof undo>) => {
    setUndo(null);
    try {
      if (JSON.stringify(await listTasks()) !== JSON.stringify(after.tasks)) {
        return setMessage('Lịch đã đổi từ lúc khôi phục nên không hoàn tác nữa, để không mất phần vừa sửa.');
      }
      await replace(before);
      setMessage('Đã trả lại dữ liệu trước khi khôi phục.');
    } catch (e) {
      setMessage(`Chưa hoàn tác được. ${(e as Error).message}`);
    }
  };
  const describe = ({ finance, tasks }: Backup) =>
    [`${entriesOf(finance).length} khoản`, `tổng ${formatVnd(totalBalance(finance))}`, tasks && `${tasks.length} việc trong lịch`]
      .filter(Boolean)
      .join(', ');
  const text = { fontSize: 15, color: c.text };

  return (
    <View>
      <SectionTitle title="Sao lưu và khôi phục" />
      <Card>
        <View style={{ paddingVertical: 12, gap: 12 }}>
          <Text style={[text, { color: c.muted }]}>
            Sao lưu cả thu chi và lịch ra một file. File có số tiền của bạn và không đặt mật khẩu, nên hãy cất ở
            nơi riêng tư.
          </Text>
          <Text style={[text, { color: c.muted }]}>
            {Platform.OS === 'ios'
              ? 'Sao lưu: chọn Lưu vào Tệp, chọn iCloud Drive (nên tạo thư mục Quanly), rồi bấm Lưu. Khôi phục: chọn file sao-luu có ngày giờ mới nhất.'
              : 'Khi điện thoại hỏi, chọn nơi cất, app tự tạo thư mục Quanly ở đó. Mỗi lần mở lại app chỉ hỏi một lần.'}
          </Text>
          {picked ? (
            <>
              <Text style={text}>
                Thay dữ liệu đang có ({describe(picked.now)}) bằng bản sao lưu ({describe(picked.backup)})?
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
                <TextButton danger label="Thay dữ liệu" onPress={() => confirm(picked)} />
                <TextButton label="Giữ dữ liệu cũ" onPress={() => setPicked(null)} />
              </View>
            </>
          ) : (
            <>
              <Button soft icon="content-save" label="Sao lưu" onPress={backup} />
              {Platform.OS === 'ios' ? (
                <Button soft icon="restore" label="Khôi phục" onPress={() => restore(pickBackup)} />
              ) : (
                <>
                  <Button soft icon="restore" label="Khôi phục bản mới nhất" onPress={() => restore(loadBackup)} />
                  <TextButton label="Chọn file khác để khôi phục" onPress={() => restore(pickBackup)} />
                </>
              )}
            </>
          )}
          {message && <Text accessibilityLiveRegion="polite" style={text}>{message}</Text>}
          {undo && undo.after.finance === data && !picked && (
            <TextButton label="Hoàn tác khôi phục" onPress={() => undoRestore(undo)} />
          )}
        </View>
      </Card>
    </View>
  );
}
