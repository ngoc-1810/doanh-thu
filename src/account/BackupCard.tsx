import { StyleSheet, Text, View } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import type { FinanceData } from '../finance/model';
import { useColors } from '../theme';
import { Card, Divider, Empty, ErrorText, OptionRow } from '../ui';
import { useAccount } from './AccountContext';
import { BACKUP_DAYS, backupName, nextBackup } from './plan';
import { timeText } from './ProfilePage';

/** Chọn lúc lưu dữ liệu lên tài khoản: ngay khi có gì mới, hoặc cách 1, 3, 7 ngày. */
export function BackupCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const { savedAt, error, backUp } = useAccount();
  const every = data.backupEvery ?? 0;
  const next = nextBackup(every, savedAt);
  return (
    <View style={{ gap: 12 }}>
      <Empty icon={error ? 'cloud-alert' : 'cloud-check'} color={error ? '#A8432F' : '#1E7A3C'}>
        {savedAt ? `Lần gần nhất: ${timeText(savedAt)}` : 'Chưa sao lưu lần nào'}
        {next && `\nLần tới: ${timeText(next)}`}
      </Empty>
      <Card>
        {BACKUP_DAYS.map((days, i) => (
          <View key={days}>
            {i > 0 && <Divider />}
            <OptionRow
              label={backupName(days)}
              icon={days ? 'calendar-clock' : 'cloud-sync'}
              color={days ? '#1B6CB0' : '#1E7A3C'}
              selected={days === every}
              onPress={() => {
                update((d) => ({ ...d, backupEvery: days || undefined }));
                backUp(); // lưu ngay lựa chọn này, rồi mới đếm ngày
              }}
            />
          </View>
        ))}
      </Card>
      <ErrorText>{error}</ErrorText>
      {next && (
        <Text style={[styles.note, { color: c.text }]}>
          Xoá app hay mất máy trước lần tới thì mất phần chưa sao lưu.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ note: { fontSize: 14, paddingHorizontal: 4 } });
