import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import { requestNotificationPermission } from '../notifications';
import { useColors } from '../theme';
import { Button, Card, SectionTitle } from '../ui';
import { REMINDER_HOUR } from './reminders';
import { syncReminders } from './schedule';

export function ReminderCard() {
  const c = useColors();
  const { data } = useFinance();
  const [message, setMessage] = useState<string | null>(null);

  const enable = async () => {
    try {
      if (!(await requestNotificationPermission())) {
        setMessage('Thông báo đang tắt. Hãy bật cho app này trong phần Cài đặt của điện thoại.');
        return;
      }
      if (data) await syncReminders(data);
      setMessage('Đã bật thông báo tổng kết.');
    } catch {
      setMessage('Chưa bật được thông báo. Hãy thử lại.');
    }
  };

  return (
    <View>
      <SectionTitle title="Thông báo tổng kết" />
      <Card>
        <View style={styles.reminder}>
          <Text style={[styles.reminderText, { color: c.text }]}>
            Gửi lúc {REMINDER_HOUR} giờ {data?.weekStart === 0 ? 'thứ Bảy' : 'Chủ nhật'} và {REMINDER_HOUR} giờ ngày cuối tháng.
          </Text>
          <Button soft icon="bell" label="Bật thông báo" onPress={enable} />
          {message && (
            <Text accessibilityLiveRegion="polite" style={[styles.reminderText, { color: c.text }]}>
              {message}
            </Text>
          )}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  reminder: { paddingVertical: 12, gap: 12 },
  reminderText: { fontSize: 14 },
});
