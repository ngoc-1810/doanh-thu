import { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, SectionTitle } from '../ui';
import { dailyReminder, setDailyReminder } from './daily-reminder';

/** Bật, tắt và chọn giờ nhắc ghi thu chi mỗi ngày. */
export function DailyReminderCard() {
  const c = useColors();
  const [on, setOn] = useState(false);
  const [time, setTime] = useState('21:00');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dailyReminder()
      .then((saved) => {
        if (!saved) return;
        setOn(true);
        setTime(saved);
      })
      .catch(() => setError('Không đọc được giờ nhắc đã lưu.'));
  }, []);

  const change = async (next: string | null) => {
    setError(null);
    try {
      if (await setDailyReminder(next)) return setOn(next !== null);
      setError('App chưa được phép gửi thông báo. Hãy bật thông báo trong Cài đặt của điện thoại.');
    } catch {
      setError('Chưa đổi được lời nhắc. Hãy thử lại.');
    }
  };

  return (
    <View>
      <SectionTitle title="Nhắc ghi thu chi" />
      <Card>
        <View style={styles.row}>
          <Badge icon="bell" color="#1B6CB0" size={36} />
          <Text style={[styles.text, { color: c.text }]}>Nhắc mỗi ngày</Text>
          <Switch
            accessibilityLabel="Nhắc ghi thu chi mỗi ngày"
            value={on}
            onValueChange={(value) => change(value ? time : null)}
            trackColor={{ true: c.accent }}
          />
        </View>
        {on && (
          <>
            <Divider />
            <View style={styles.row}>
              <Text style={[styles.text, { color: c.text }]}>Giờ nhắc</Text>
              <DateField
                mode="time"
                day="2026-01-01"
                time={time}
                onDay={() => {}}
                onTime={(next) => {
                  setTime(next);
                  change(next);
                }}
              />
            </View>
          </>
        )}
        <ErrorText>{error}</ErrorText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 4 },
  text: { flex: 1, fontSize: 16 },
});
