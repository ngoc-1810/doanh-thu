import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { onReminderDone } from '@/reminders';
import { festivalsOn, lunarOf, lunarText, nextFestivals } from '@/schedule/lunar';
import { addDays, clashes, isDay, occurrencesOn, overdue, toDate, toDay, type Occurrence, type Task } from '@/schedule/model';
import { parseReminderKey } from '@/schedule/plan';
import { addTask, deleteTask, listTasks, moveOccurrence, onTasksChanged, saveDone, updateTask, type TaskInput } from '@/schedule/store';
import { syncReminders } from '@/schedule/sync';
import { useFinance } from '@/finance/FinanceContext';
import { throwAway } from '@/finance/model';
import { MonthCalendar } from '@/schedule/month-calendar';
import { kindOf, useKinds } from '@/schedule/kinds';
import { TaskForm } from '@/schedule/task-form';
import { TaskList } from '@/schedule/TaskList';
import { WEEKDAYS, WeekSheet } from '@/schedule/WeekSheet';
import { YearSheet } from '@/schedule/YearSheet';
import { TaskRow } from '@/schedule/TaskRow';
import { tap } from '../motion';
import { useColors } from '@/theme';
import { Card, Divider, Empty, ErrorText, Fab, FAB_SPACE, IconButton, Row, Screen, SectionTitle, Segmented, TextButton, Title } from '@/ui';

const VIEWS = [{ value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }, { value: 'year', label: 'Năm' }] as const;

type Editing =
  | (Task & { on?: string }) // sửa việc; on là buổi vừa chạm
  | { title: string }; // thêm mới

export default function LichScreen() {
  const c = useColors();
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [picked, setPicked] = useState<string | null>(null); // null: luôn là hôm nay, kể cả khi qua nửa đêm
  const [editing, setEditing] = useState<Editing | null>(null);
  const [listing, setListing] = useState<'all' | 'week' | 'year' | null>(null); // đang mở danh sách nào
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  // Trang chủ mở thẳng tới một ngày, ví dụ /lich?ngay=2026-12-31.
  const { ngay } = useLocalSearchParams<{ ngay?: string }>();
  useEffect(() => {
    if (!ngay) return;
    if (isDay(ngay)) setPicked(ngay === toDay(new Date()) ? null : ngay);
    router.setParams({ ngay: undefined });
  }, [ngay]);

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
            : 'App chưa được phép gửi thông báo hoặc đặt báo thức nên chưa nhắc đủ. Hãy bật trong Cài đặt của điện thoại.',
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
    const stopTasks = onTasksChanged((replaced) => void (replaced && refresh()));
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
      stopTasks();
      stopDone();
    };
  }, [refresh]);
  useFocusEffect(useCallback(() => void refresh(), [refresh])); // việc có thể vừa được tích ở Trang chủ

  const { data, update } = useFinance();
  const weekStart = data?.weekStart;
  const kinds = useKinds();
  const today = toDay(now);
  const day = picked ?? today;
  const late = tasks ? overdue(tasks, now).filter((o) => o.day !== day) : [];
  const list = tasks ? occurrencesOn(tasks, day) : [];
  const date = toDate(day);
  const relative = { [addDays(today, -1)]: 'Hôm qua', [today]: 'Hôm nay', [addDays(today, 1)]: 'Ngày mai' }[day];
  const go = (target: string) => setPicked(target === today ? null : target);

  const festivals = festivalsOn(day);

  // Dưới ngày dương là ngày âm, có lễ thì đậm màu; chấm là số việc, nhiều nhất ba chấm.
  const mark = (d: string) => {
    const works = occurrencesOn(tasks ?? [], d);
    const count = works.length;
    const lunar = lunarOf(d);
    const names = festivalsOn(d);
    const dots = works.slice(0, 3).map((o, i) => (
      <View key={i} style={[styles.dot, { backgroundColor: kindOf(kinds, o.task.kind)?.color ?? c.accent }]} />
    ));
    return {
      label: [`âm lịch ${lunar.day}/${lunar.month}`, ...names, count > 0 && `${count} việc`].filter(Boolean).join(', '),
      view: (
        <>
          <Text
            maxFontSizeMultiplier={1.2}
            style={[styles.lunar, names.length > 0 ? { color: c.accent, fontWeight: '700' } : { color: c.muted }]}
          >
            {lunar.day === 1 ? `1/${lunar.month}` : lunar.day}
          </Text>
          <View style={styles.dots}>{dots}</View>
        </>
      ),
    };
  };

  const toggle = async (o: Occurrence) => {
    try {
      await saveDone(o.task.id, o.day, !o.done);
      tap();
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

  // list là các việc cùng nhóm hiện, để xét trùng giờ.
  const row = (o: Occurrence, i: number, list: Occurrence[], shown = day) => (
    <View key={`${o.task.id}-${o.day}`}>
      {i > 0 && <Divider />}
      <TaskRow o={o} day={shown} now={now} onToggle={() => toggle(o)} clash={clashes(o, list)} onPress={() => setEditing({ ...o.task, on: o.day })} />
    </View>
  );

  const form = editing && (
    <TaskForm
      initial={'id' in editing ? editing : { ...editing, day, time: day === today ? nextHour(now) : '08:00', repeat: 'none' }}
      on={'id' in editing ? editing.on : undefined}
      onClose={() => setEditing(null)}
      onSave={async (input: TaskInput, moved) => {
        if ('id' in editing) await (moved ? moveOccurrence(editing, moved, input) : updateTask(editing.id, input));
        else await addTask(input);
        saved();
      }}
      onCopy={async (input) => {
        await addTask(input);
        saved();
      }}
      onDelete={
        !('id' in editing)
          ? undefined
          : async () => {
              const { on: _, ...item } = editing;
              update((d) => throwAway(d, { type: 'task', item }));
              await deleteTask(editing.id);
              saved();
            }
      }
    />
  );

  return (
    <Screen>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Title>Lịch</Title>
          <View style={styles.icons}>
            <IconButton icon="magnify" label="Mọi việc" onPress={() => setListing('all')} />
          </View>
        </View>
        <ErrorText>{error}</ErrorText>
        {/* Tuần và Năm mở thành trang riêng, quay lại là về Tháng. */}
        <Segmented options={VIEWS} value="month" onChange={(view) => view !== 'month' && setListing(view)} />
        <MonthCalendar weekStart={weekStart} mark={mark} day={day} today={today} onPick={go} />
        {late.length > 0 && (
          <View>
            <SectionTitle title="Chưa hoàn thành" />
            <Card>{late.map(row)}</Card>
          </View>
        )}
        <View>
          <View style={styles.dayHeader}>
            <View style={[styles.dayBadge, { backgroundColor: c.tint }]}>
              <Text style={{ fontSize: 26, fontWeight: '800', color: c.accent }}>{date.getDate()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[styles.dayText, { color: c.text }]}>
                {relative ?? WEEKDAYS[date.getDay()]}
              </Text>
              <Text style={{ fontSize: 14, color: c.muted }}>
                {relative && `${WEEKDAYS[date.getDay()]}, `}
                {day.split('-').reverse().join('/')}
                {list.length > 0 && ` · Xong ${list.filter((o) => o.done).length}/${list.length}`}
              </Text>
              <Text style={{ fontSize: 14, color: c.muted }}>{lunarText(lunarOf(day))}</Text>
            </View>
            {day !== today && <TextButton label="Hôm nay" onPress={() => setPicked(null)} />}
          </View>
          <Card>
            {festivals.map((name, i) => (
              <View key={name}>
                {i > 0 && <Divider />}
                <Row
                  label={name}
                  icon="party-popper"
                  color="#B0306A"
                  value={day >= today && !list.some((o) => o.task.title === name) ? 'Đặt nhắc' : undefined}
                  onPress={() => setEditing({ title: name })}
                />
              </View>
            ))}
            {festivals.length > 0 && list.length > 0 && <Divider />}
            {list.map(row)}
            {tasks && list.length + festivals.length === 0 && <Empty icon="calendar-blank" color="#1B6CB0">Ngày này chưa có việc nào.</Empty>}
          </Card>
        </View>
        <View>
          <SectionTitle title="Ngày lễ sắp tới" />
          <Card>
            {nextFestivals(today, 4).map((f, i) => (
              <View key={f.day}>
                {i > 0 && <Divider />}
                <Row
                  label={f.names.join(', ')}
                  icon="party-popper"
                  color="#B0306A"
                  value={f.day.slice(5).split('-').reverse().join('/')}
                  onPress={() => {
                    go(f.day);
                    scroll.current?.scrollTo({ y: 0 });
                  }}
                />
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
      <Fab label="Thêm việc" onPress={() => setEditing({ title: '' })} />
      {listing === 'week' && (
        <WeekSheet
          tasks={tasks ?? []} day={day} today={today} weekStart={weekStart}
          row={(o, i, all) => row(o, i, all, o.day)} onClose={() => setListing(null)}
        >
          {form}
        </WeekSheet>
      )}
      {listing === 'year' && (
        <YearSheet
          tasks={tasks ?? []} day={day} today={today} weekStart={weekStart} onClose={() => setListing(null)}
          onPick={(target) => {
            go(target);
            setListing(null);
          }}
        />
      )}
      {listing === 'all' && (
        <TaskList tasks={tasks ?? []} now={now} onPick={setEditing} onClose={() => setListing(null)}>
          {form}
        </TaskList>
      )}
      {!listing && form}
    </Screen>
  );
}

// Sau 23 giờ thì không còn giờ chẵn nào trong ngày, nên gợi ý phút cuối ngày.
const nextHour = (now: Date) =>
  now.getHours() === 23 ? '23:59' : `${String(now.getHours() + 1).padStart(2, '0')}:00`;

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: FAB_SPACE, gap: 8 },
  icons: { flexDirection: 'row' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingTop: 12, paddingBottom: 8,
  },
  dayBadge: { width: 56, height: 56, borderRadius: 18, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 18, fontWeight: '700' },
  lunar: { fontSize: 12, lineHeight: 14, marginTop: -2 },
  dots: { flexDirection: 'row', gap: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
