import Storage from 'expo-sqlite/kv-store';
import { useTheme } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { requestNotificationPermission } from '@/notifications';
import { cancelReminder, onReminderDone, scheduleReminder } from '@/reminders';

const KEY = 'thu-nhac';
const DELAYS = [1, 5, 15];

type Active = { title: string; startAt: number; count: number };

export default function ThuNhacScreen() {
  const { colors } = useTheme();
  const [title, setTitle] = useState('Uống nước');
  const [delay, setDelay] = useState(DELAYS[0]);
  const [active, setActive] = useState<Active | null>(null);
  const [message, setMessage] = useState('');
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    let unmounted = false;
    let stop = () => {};
    Storage.getItem(KEY)
      .then((saved) => saved && setActive(JSON.parse(saved)))
      .catch(console.error)
      // Nghe sau khi đọc xong, để dữ liệu cũ không ghi đè lần bấm Hoàn thành vừa mở app.
      .finally(() => {
        if (unmounted) return;
        stop = onReminderDone((key) => {
          if (key === KEY) finish();
        });
      });
    return () => {
      unmounted = true;
      stop();
    };
  }, []);

  function finish() {
    setActive(null);
    setMessage('Đã hoàn thành. Các lần nhắc còn lại đã hủy.');
    Storage.removeItem(KEY).catch(console.error);
  }

  async function start() {
    try {
      const granted = await requestNotificationPermission();
      setDenied(!granted);
      if (!granted) {
        setMessage(
          Platform.OS === 'web'
            ? 'Trình duyệt không hỗ trợ phần nhắc này. Hãy mở app trên điện thoại.'
            : 'App chưa được phép gửi thông báo. Hãy bật trong Cài đặt.'
        );
        return;
      }
      const startAt = Date.now() + delay * 60_000;
      const name = title.trim() || 'Nhắc việc';
      const count = await scheduleReminder({ key: KEY, title: name, startAt: new Date(startAt), everyMinutes: 1 });
      const next = { title: name, startAt, count };
      await Storage.setItem(KEY, JSON.stringify(next));
      setActive(next);
      setMessage('');
    } catch (error) {
      // Lưu lỗi thì màn hình không có chỗ để hủy, nên bỏ luôn chuỗi vừa đặt.
      await cancelReminder(KEY).catch(console.error);
      setMessage(`Không đặt được lời nhắc: ${error}`);
    }
  }

  async function complete() {
    try {
      await cancelReminder(KEY);
      finish();
    } catch (error) {
      setMessage(`Chưa hủy được lời nhắc: ${error}`);
    }
  }

  const text = { color: colors.text };
  const button = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.button, { backgroundColor: colors.primary }]}>
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {active ? (
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.title, text]}>{active.title}</Text>
          <Text style={[styles.body, text]}>
            Bắt đầu nhắc lúc {new Date(active.startAt).toLocaleTimeString('vi-VN')}, nhắc {active.count} lần, mỗi lần
            cách 1 phút, cho đến khi bạn bấm Hoàn thành.
          </Text>
          {button('✓ Hoàn thành', complete)}
        </View>
      ) : (
        <>
          <Text style={[styles.body, text]}>Việc cần nhắc</Text>
          <TextInput
            accessibilityLabel="Việc cần nhắc"
            value={title}
            onChangeText={setTitle}
            style={[styles.input, text, { borderColor: colors.border, backgroundColor: colors.card }]}
          />
          <Text style={[styles.body, text]}>Nhắc sau</Text>
          <View style={styles.row}>
            {DELAYS.map((minutes) => (
              <Pressable
                key={minutes}
                accessibilityRole="radio"
                accessibilityState={{ checked: minutes === delay }}
                onPress={() => setDelay(minutes)}
                style={[styles.chip, { borderColor: minutes === delay ? colors.primary : colors.border }]}>
                <Text style={text}>{minutes} phút</Text>
              </Pressable>
            ))}
          </View>
          {button('Đặt nhắc', start)}
        </>
      )}
      {message !== '' && <Text style={[styles.body, text]}>{message}</Text>}
      {denied && Platform.OS !== 'web' && button('Mở Cài đặt', () => Linking.openSettings())}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20, gap: 14 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 14 },
  title: { fontSize: 22, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 22 },
  input: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 16 },
  row: { flexDirection: 'row', gap: 10 },
  chip: { borderWidth: 2, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16 },
  button: { borderRadius: 10, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
