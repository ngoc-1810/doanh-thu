import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card, SectionTitle, TextButton } from '../ui';
import { pickBackup, saveBackup } from './export';
import { useFinance } from './FinanceContext';
import { applyRecurring, entriesOf, formatVnd, toDateString, totalBalance, type FinanceData } from './model';

/** Lưu toàn bộ dữ liệu thu chi ra file, và khôi phục từ file đó khi đổi máy hoặc cài lại app. */
export function BackupCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [message, setMessage] = useState<string | null>(null);
  const [picked, setPicked] = useState<FinanceData | null>(null); // đã chọn, chờ xác nhận
  // Hoàn tác chỉ hiện khi chưa ghi gì thêm từ lúc khôi phục, để không làm mất khoản vừa ghi.
  const [undo, setUndo] = useState<{ before: FinanceData; after: FinanceData } | null>(null);

  const backup = async () => {
    setMessage(null);
    try {
      if (await saveBackup(data)) setMessage('Đã tạo file sao lưu.');
    } catch {
      setMessage('Chưa tạo được file sao lưu. Hãy thử lại.');
    }
  };
  const pick = async () => {
    setMessage(null);
    try {
      setPicked(await pickBackup());
    } catch {
      setMessage('File này không phải file sao lưu của app, hoặc đã hỏng. Dữ liệu trên máy không đổi.');
    }
  };
  const replace = (next: FinanceData, done: string) => {
    const after = applyRecurring(next, toDateString(new Date()));
    update(() => after);
    setPicked(null);
    setUndo(next === undo?.before ? null : { before: data, after });
    setMessage(done);
  };
  const describe = (d: FinanceData) => `${entriesOf(d).length} khoản, tổng ${formatVnd(totalBalance(d))}`;
  const text = { fontSize: 15, color: c.text };

  return (
    <View>
      <SectionTitle title="Sao lưu và khôi phục" />
      <Card>
        <View style={{ paddingVertical: 12, gap: 12 }}>
          <Text style={[text, { color: c.muted }]}>
            File sao lưu giữ toàn bộ dữ liệu thu chi, không gồm lịch. File có số tiền của bạn và không đặt mật
            khẩu, nên hãy cất ở nơi riêng tư.
          </Text>
          {Platform.OS === 'ios' && (
            <Text style={[text, { color: c.muted }]}>
              Để cất vào iCloud: bấm Tạo file sao lưu, chọn Lưu vào Tệp rồi chọn iCloud Drive. Khi khôi phục thì
              chọn lại file đó trong iCloud Drive.
            </Text>
          )}
          {picked ? (
            <>
              <Text style={text}>
                Thay dữ liệu đang có ({describe(data)}) bằng dữ liệu trong file ({describe(picked)})?
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
                <TextButton danger label="Thay dữ liệu" onPress={() => replace(picked, 'Đã khôi phục.')} />
                <TextButton label="Giữ dữ liệu cũ" onPress={() => setPicked(null)} />
              </View>
            </>
          ) : (
            <>
              <Button soft icon="content-save" label="Tạo file sao lưu" onPress={backup} />
              <Button soft icon="restore" label="Khôi phục từ file" onPress={pick} />
            </>
          )}
          {message && <Text accessibilityLiveRegion="polite" style={text}>{message}</Text>}
          {undo && undo.after === data && !picked && (
            <TextButton
              label="Hoàn tác khôi phục"
              onPress={() => replace(undo.before, 'Đã trả lại dữ liệu trước khi khôi phục.')}
            />
          )}
        </View>
      </Card>
    </View>
  );
}
