import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { onReminderDone } from '@/reminders';
import { addDays, occurrencesOn, overdue, toDate, toDay, type Occurrence, type Task } from '@/schedule/model';
import { parseReminderKey } from '@/schedule/plan';
import { addTask, deleteTask, listTasks, saveDone, updateTask, type TaskInput } from '@/schedule/store';
import { syncReminders } from '@/schedule/sync';
import { MonthCalendar } from '@/schedule/month-calendar';
import { TaskForm } from '@/schedule/task-form';
import { TaskRow } from '@/schedule/TaskRow';
import { useColors } from '@/theme';
import { Card, Divider, ErrorText, Fab, FAB_SPACE, Screen, SectionTitle, TextButton, Title } from '@/ui';

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export default function LichScreen() {
  const c = useColors();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [picked, setPicked] = useState<string | null>(null); // null: luôn là hôm nay, kể cả khi qua nửa đêm
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setTasks(await listTasks());
      setNow(new Date());
      setError(null);
    } catch {
      setError('Không đọc được dữ liệu lịch.');
      return;
    }
    try {
      const allowed = await syncReminders();
      if (!allowed) {
        setError(
          Platform.OS === 'web'
            ? 'Trình duyệt không gửi được lời nhắc. Hãy mở app trên điện thoại.'
            : 'App chưa được phép gửi thông báo nên chưa nhắc được. Hãy bật thông báo trong Cài đặt.',
        );
      }
    } catch {
      setError('Chưa đặt được lời nhắc. Hãy đóng app rồi mở lại.');
    }
  }, []);

  useEffect(() => {
    refresh();
    const clock = setInterval(() => setNow(new Date()), 30_000);
    const app = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    const stopDone = onReminderDone(async (key) => {
      const hit = parseReminderKey(key);
      if (!hit) return;
      // Nút trên thông báo mở app: đưa về đúng ngày của việc vừa tích, dù trước đó đang ở tab nào.
      setPicked(hit.day === toDay(new Date()) ? null : hit.day);
      router.navigate('/lich');
      try {
        await saveDone(hit.id, hit.day, true);
      } catch {
        setError('Chưa lưu được. Hãy thử lại.');
        return;
      }
      await refresh();
    });
    return () => {
      clearInterval(clock);
      app.remove();
      stopDone();
    };
  }, [refresh]);
  useFocusEffect(useCallback(() => void refresh(), [refresh])); // việc có thể vừa được tích ở Trang chủ

  const today = toDay(now);
  const day = picked ?? today;
  const late = tasks ? overdue(tasks, now).filter((o) => o.day !== day) : [];
  const list = tasks ? occurrencesOn(tasks, day) : [];
  const date = toDate(day);
  const relative = { [addDays(today, -1)]: 'Hôm qua', [today]: 'Hôm nay', [addDays(today, 1)]: 'Ngày mai' }[day];
  const go = (target: string) => setPicked(target === today ? null : target);

  // Chấm dưới ngày là số việc, nhiều nhất ba chấm.
  const mark = (d: string) => {
    const count = occurrencesOn(tasks ?? [], d).length;
    if (!count) return null;
    const dots = Array.from({ length: Math.min(count, 3) }, (_, i) => (
      <View key={i} style={[styles.dot, { backgroundColor: c.accent }]} />
    ));
    return { label: `${count} việc`, view: <View style={styles.dots}>{dots}</View> };
  };

  const toggle = async (o: Occurrence) => {
    try {
      await saveDone(o.task.id, o.day, !o.done);
    } catch {
      setError('Chưa lưu được. Hãy thử lại.');
      return;
    }
    await refresh();
  };
  // Đóng form ngay khi đã lưu; đặt lời nhắc chạy tiếp phía sau.
  const saved = () => {
    setEditing(null);
    refresh();
  };

  const row = (o: Occurrence, i: number) => (
    <View key={`${o.task.id}-${o.day}`}>
      {i > 0 && <Divider />}
      <TaskRow o={o} day={day} now={now} onToggle={() => toggle(o)} onPress={() => setEditing(o.task)} />
    </View>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Lịch</Title>
        <ErrorText>{error}</ErrorText>
        <MonthCalendar mark={mark} day={day} today={today} onPick={go} />
        {late.length > 0 && (
          <View>
            <SectionTitle title="Chưa hoàn thành" />
            <Card>{late.map(row)}</Card>
          </View>
        )}
        <View>
          <View style={styles.dayHeader}>
            <View>
              <Text accessibilityRole="header" style={[styles.dayText, { color: c.text }]}>
                {relative ?? WEEKDAYS[date.getDay()]}
              </Text>
              <Text style={{ fontSize: 14, color: c.muted }}>
                {relative && `${WEEKDAYS[date.getDay()]}, `}
                {day.split('-').reverse().join('/')}
                {list.length > 0 && ` · Xong ${list.filter((o) => o.done).length}/${list.length}`}
              </Text>
            </View>
            {day !== today && <TextButton label="Về hôm nay" onPress={() => setPicked(null)} />}
          </View>
          <Card>
            {list.map(row)}
            {tasks && list.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Ngày này chưa có việc nào.</Text>}
          </Card>
        </View>
      </ScrollView>
      <Fab label="Thêm việc" onPress={() => setEditing('new')} />
      {editing && (
        <TaskForm
          initial={editing === 'new' ? { title: '', day, time: nextHour(now), repeat: 'none' } : editing}
          onClose={() => setEditing(null)}
          onSave={async (input: TaskInput) => {
            await (editing === 'new' ? addTask(input) : updateTask(editing.id, input));
            saved();
          }}
          onDelete={
            editing === 'new'
              ? undefined
              : async () => {
                  await deleteTask(editing.id);
                  saved();
                }
          }
        />
      )}
    </Screen>
  );
}

// Sau 23 giờ thì không còn giờ chẵn nào trong ngày, nên gợi ý phút cuối ngày.
const nextHour = (now: Date) =>
  now.getHours() === 23 ? '23:59' : `${String(now.getHours() + 1).padStart(2, '0')}:00`;

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: FAB_SPACE, gap: 8 },
  dayHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56,
    paddingHorizontal: 4, marginTop: 4,
  },
  dayText: { fontSize: 18, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  empty: { fontSize: 15, textAlign: 'center', paddingVertical: 20 },
});
