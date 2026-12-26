import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import type { NotifyKind } from '../finance/model';
import { requestNotificationPermission } from '../notifications';
import { DateField } from '../schedule/date-field';
import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, SectionTitle, Toggle, type IconName } from '../ui';
import { notifyTime } from './reminders';

/** Bật, tắt và chọn giờ cho thông báo tổng kết và ngày hẹn. Đổi xong thì SummaryReminders tự đặt lại. */
export function ReminderCard() {
  const c = useColors();
  const { data, update } = useFinance();
  const [error, setError] = useState<string | null>(null);

  const askPermission = async () => {
    try {
      const allowed = await requestNotificationPermission();
      setError(allowed ? null : 'App chưa được phép gửi thông báo. Hãy bật thông báo trong Cài đặt của điện thoại.');
    } catch {
      setError('Chưa bật được thông báo. Hãy thử lại.');
    }
  };
  useEffect(() => void askPermission(), []);

  if (!data) return null;
  const set = (kind: NotifyKind, time: string) => update((d) => ({ ...d, notify: { ...d.notify, [kind]: time } }));
  const rows: { kind: NotifyKind; label: string; note: string; icon: IconName; color: string }[] = [
    { kind: 'week', label: 'Tổng kết tuần', note: data.weekStart === 0 ? 'Thứ bảy' : 'Chủ nhật', icon: 'calendar-week', color: '#1B6CB0' },
    { kind: 'month', label: 'Tổng kết tháng', note: 'Ngày cuối tháng', icon: 'chart-bar', color: '#6A4BB0' },
    { kind: 'due', label: 'Ngày hẹn', note: 'Nợ, thẻ, hoá đơn, chuyến đi', icon: 'calendar-clock', color: '#A65A00' },
  ];
  return (
    <View>
      <SectionTitle title="Tổng kết và ngày hẹn" />
      <Card>
        {rows.map(({ kind, label, note, icon, color }, i) => {
          const time = notifyTime(data, kind);
          return (
            <View key={kind}>
              {i > 0 && <Divider />}
              <View style={styles.row}>
                <Badge icon={icon} color={color} size={36} />
                <View style={styles.flex}>
                  <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
                  <Text style={{ fontSize: 14, color: c.muted }}>{note}</Text>
                </View>
                <Toggle
                  accessibilityLabel={label}
                  value={time !== null}
                  onValueChange={(on) => {
                    // Bật lại thì về giờ mặc định.
                    update((d) => ({ ...d, notify: { ...d.notify, [kind]: on ? undefined : 'off' } }));
                    if (on) askPermission();
                  }}
                />
              </View>
              {time && (
                <View style={styles.time}>
                  <Text style={[styles.flex, { fontSize: 14, color: c.muted }]}>Giờ gửi</Text>
                  <DateField mode="time" day="2026-01-01" time={time} onDay={() => {}} onTime={(next) => set(kind, next)} />
                </View>
              )}
            </View>
          );
        })}
        {error && <View style={{ paddingBottom: 12 }}><ErrorText>{error}</ErrorText></View>}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  time: { flexDirection: 'row', alignItems: 'center', paddingLeft: 48, paddingBottom: 8 },
  flex: { flex: 1 },
});
