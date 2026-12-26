import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { applyTasks, listTasks } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, IconButton, Segmented, TextButton, type IconName } from '../ui';
import { countAll } from './books';
import { useFinance } from './FinanceContext';
import { MAX_MONTH_START, parseSaved, type FinanceData } from './model';

const WEEK_STARTS = [{ value: '1', label: 'Thứ hai' }, { value: '0', label: 'Chủ nhật' }] as const;

const KINDS = [{ value: 'expense', label: 'Chi' }, { value: 'income', label: 'Thu' }] as const;

/** Ngày đầu tháng, tháng đầu năm, thứ đầu tuần, loại mở sẵn khi ghi khoản, và xoá tất cả dữ liệu. */
export function SettingsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const { monthStart = 1, yearStart = 1, weekStart = 1, defaultKind = 'expense' } = data;

  const erase = async () => {
    setConfirming(false);
    try {
      await applyTasks(await listTasks(), []);
      update(() => parseSaved(null));
      syncReminders().catch(console.error); // tab Lịch sẽ báo nếu chưa gỡ được lời nhắc
      setMessage(null);
    } catch {
      setMessage('Chưa xoá hết được dữ liệu. Hãy thử lại.');
    }
  };

  return (
    <View style={styles.list}>
      <Card>
        <Stepper
          icon="calendar-month" label="Ngày đầu tháng" unit="ngày" max={MAX_MONTH_START} value={monthStart}
          onChange={(day) => update((d) => ({ ...d, monthStart: day }))}
        />
        <Divider />
        <Stepper
          icon="calendar-star" label="Tháng đầu năm" unit="tháng" max={12} value={yearStart}
          onChange={(month) => update((d) => ({ ...d, yearStart: month }))}
        />
        <Divider />
        <View style={styles.week}>
          <Text style={{ fontSize: 16, color: c.text }}>Ngày đầu tuần</Text>
          <Segmented
            options={WEEK_STARTS} value={weekStart === 0 ? '0' : '1'}
            onChange={(value) => update((d) => ({ ...d, weekStart: Number(value) }))}
          />
        </View>
        <Divider />
        <View style={styles.week}>
          <Text style={{ fontSize: 16, color: c.text }}>Mở sẵn khi ghi khoản</Text>
          <Segmented options={KINDS} value={defaultKind} onChange={(kind) => update((d) => ({ ...d, defaultKind: kind }))} />
        </View>
      </Card>
      <Card>
        {confirming ? (
          <View style={styles.week}>
            <Text style={{ fontSize: 14, color: c.danger }}>
              Xoá {countAll(data)} khoản thu chi, mọi sổ, ví, ngân sách, chuyến đi và việc trong lịch, cả trên tài khoản và các
              máy khác đang đăng nhập. Không lấy lại được.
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

/** Một dòng chọn số từ 1 đến `max` bằng nút trừ và cộng. */
export function Stepper(props: { icon: IconName; label: string; unit: string; max: number; value: number; onChange: (value: number) => void }) {
  const c = useColors();
  const { unit, value, onChange } = props;
  return (
    <View style={styles.row}>
      <Badge icon={props.icon} color="#1B6CB0" size={36} />
      <Text style={[styles.text, { color: c.text }]}>{props.label}</Text>
      <IconButton icon="minus" label={`Lùi một ${unit}`} disabled={value <= 1} onPress={() => onChange(value - 1)} />
      <Text accessibilityLabel={`${props.label}: ${value}`} style={[styles.number, { color: c.text }]}>{value}</Text>
      <IconButton icon="plus" label={`Tới một ${unit}`} disabled={value >= props.max} onPress={() => onChange(value + 1)} />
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
