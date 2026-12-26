import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, IconButton, Segmented, TextButton } from '../ui';
import { applyBackup } from './backup';
import { countAll } from './books';
import { useFinance } from './FinanceContext';
import { MAX_MONTH_START, parseSaved, type FinanceData } from './model';

const WEEK_STARTS = [{ value: '1', label: 'Thứ hai' }, { value: '0', label: 'Chủ nhật' }] as const;

/** Ngày bắt đầu tháng, thứ bắt đầu tuần, và xoá tất cả dữ liệu. */
export function SettingsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { monthStart = 1, weekStart = 1 } = data;
  const setMonthStart = (day: number) => update((d) => ({ ...d, monthStart: day }));

  const erase = async () => {
    setConfirming(false);
    try {
      await applyBackup({ finance: parseSaved(null), tasks: [] }, update);
      setMessage(null);
    } catch {
      setMessage('Chưa xoá hết được dữ liệu. Hãy thử lại.');
    }
  };

  return (
    <View style={styles.list}>
      <Card>
        <View style={styles.row}>
          <Badge icon="calendar-month" color="#1B6CB0" size={36} />
          <Text style={[styles.text, { color: c.text }]}>Ngày đầu tháng</Text>
          <IconButton icon="minus" label="Lùi một ngày" disabled={monthStart <= 1} onPress={() => setMonthStart(monthStart - 1)} />
          <Text accessibilityLabel={`Ngày ${monthStart}`} style={[styles.number, { color: c.text }]}>{monthStart}</Text>
          <IconButton
            icon="plus" label="Tới một ngày" disabled={monthStart >= MAX_MONTH_START}
            onPress={() => setMonthStart(monthStart + 1)}
          />
        </View>
        <Divider />
        <View style={styles.week}>
          <Text style={{ fontSize: 16, color: c.text }}>Ngày đầu tuần</Text>
          <Segmented
            options={WEEK_STARTS} value={weekStart === 0 ? '0' : '1'}
            onChange={(value) => update((d) => ({ ...d, weekStart: Number(value) }))}
          />
        </View>
      </Card>
      <Card>
        {confirming ? (
          <View style={styles.week}>
            <Text style={{ fontSize: 14, color: c.danger }}>
              Xoá {countAll(data)} khoản thu chi, mọi sổ, ví, ngân sách, chuyến đi và việc trong lịch trên máy này. Không lấy lại
              được. Bản đã lưu trên tài khoản thì chưa bị xoá, app sẽ hỏi bạn giữ bản nào.
            </Text>
            <View style={styles.actions}>
              <TextButton label="Không xoá" onPress={() => setConfirming(false)} />
              <TextButton danger label="Xoá tất cả" onPress={erase} />
            </View>
          </View>
        ) : (
          <TextButton danger label="Xoá tất cả dữ liệu" onPress={() => setConfirming(true)} />
        )}
        <ErrorText>{message}</ErrorText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 56 },
  text: { flex: 1, minWidth: 0, fontSize: 16 },
  number: { fontSize: 16, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  week: { paddingVertical: 12, gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
});
