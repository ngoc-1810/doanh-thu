import { router, useTheme } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { onReminderDone } from '@/reminders';
import { addDays, occurrencesOn, overdue, toDate, toDay, type Occurrence, type Task } from '@/schedule/model';
import { parseReminderKey } from '@/schedule/plan';
import { addTask, deleteTask, listTasks, saveDone, updateTask, type TaskInput } from '@/schedule/store';
import { syncReminders } from '@/schedule/sync';
import { TaskForm } from '@/schedule/task-form';

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

export default function LichScreen() {
  const { colors } = useTheme();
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
      router.navigate('/');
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

  const today = toDay(now);
  const day = picked ?? today;
  const late = tasks ? overdue(tasks, now).filter((o) => o.day !== day) : [];
  const list = tasks ? occurrencesOn(tasks, day) : [];
  const date = toDate(day);
  const relative = { [addDays(today, -1)]: 'Hôm qua', [today]: 'Hôm nay', [addDays(today, 1)]: 'Ngày mai' }[day];
  const go = (target: string) => setPicked(target === today ? null : target);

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

  const row = (o: Occurrence) => {
    const isLate = !o.done && o.at <= now;
    return (
      <View key={`${o.task.id}-${o.day}`} style={[styles.row, { backgroundColor: colors.card }]}>
        <Pressable
          accessibilityRole="checkbox"
          aria-checked={o.done}
          accessibilityLabel={`Hoàn thành: ${o.task.title}`}
          style={styles.check}
          onPress={() => toggle(o)}>
          <View style={[styles.circle, { borderColor: o.done ? '#248a3d' : '#8a8a8e' }, o.done && styles.circleDone]}>
            {o.done && <Text style={styles.tick}>✓</Text>}
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityHint="Sửa việc" style={styles.body} onPress={() => setEditing(o.task)}>
          <Text style={[{ color: colors.text, fontSize: 16 }, o.done && styles.done]}>{o.task.title}</Text>
          <Text style={{ color: isLate ? '#d70015' : '#6e6e73' }}>
            {o.task.time}
            {o.day !== day && `, ${o.day.split('-').reverse().slice(0, 2).join('/')}`}
            {o.task.repeat === 'daily' && ' · Hằng ngày'}
            {isLate && ' · Đã đến giờ'}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ngày trước" style={styles.arrow} onPress={() => go(addDays(day, -1))}>
          <Text style={[styles.arrowText, { color: colors.primary }]}>‹</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityHint="Về hôm nay" style={styles.day} onPress={() => setPicked(null)}>
          <Text style={[styles.dayText, { color: colors.text }]}>{relative ?? WEEKDAYS[date.getDay()]}</Text>
          <Text style={{ color: '#6e6e73' }}>
            {relative && `${WEEKDAYS[date.getDay()]}, `}
            {day.split('-').reverse().join('/')}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Ngày sau" style={styles.arrow} onPress={() => go(addDays(day, 1))}>
          <Text style={[styles.arrowText, { color: colors.primary }]}>›</Text>
        </Pressable>
      </View>
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <ScrollView contentContainerStyle={styles.list}>
        {late.length > 0 && <Text style={styles.section}>Chưa hoàn thành</Text>}
        {late.map(row)}
        {late.length > 0 && list.length > 0 && <Text style={styles.section}>Trong ngày</Text>}
        {list.map(row)}
        {tasks && list.length === 0 && <Text style={styles.empty}>Ngày này chưa có việc nào.</Text>}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        style={[styles.add, { backgroundColor: colors.primary }]}
        onPress={() => setEditing('new')}>
        <Text style={styles.addText}>+ Thêm việc</Text>
      </Pressable>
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
    </View>
  );
}

// Sau 23 giờ thì không còn giờ chẵn nào trong ngày, nên gợi ý phút cuối ngày.
const nextHour = (now: Date) =>
  now.getHours() === 23 ? '23:59' : `${String(now.getHours() + 1).padStart(2, '0')}:00`;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', padding: 8 },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 32, lineHeight: 36 },
  day: { flex: 1, alignItems: 'center' },
  dayText: { fontSize: 20, fontWeight: '600' },
  list: { paddingHorizontal: 16, paddingBottom: 96, gap: 8 },
  section: { color: '#6e6e73', fontWeight: '600', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 12 },
  check: { width: 52, minHeight: 60, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  circleDone: { backgroundColor: '#248a3d' },
  tick: { color: '#fff', fontWeight: '700' },
  body: { flex: 1, paddingVertical: 10, paddingRight: 12, gap: 2 },
  done: { textDecorationLine: 'line-through', opacity: 0.5 },
  empty: { color: '#6e6e73', textAlign: 'center', marginTop: 48, fontSize: 16 },
  error: { color: '#d70015', paddingHorizontal: 16, paddingBottom: 8 },
  add: { position: 'absolute', right: 16, bottom: 16, borderRadius: 24, paddingHorizontal: 20, height: 48, justifyContent: 'center' },
  addText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
