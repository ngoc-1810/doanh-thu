import { router, useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EntryRow } from '@/finance/EntryRow';
import { EntrySheet } from '@/finance/EntrySheet';
import { useFinance } from '@/finance/FinanceContext';
import { homeItems, type HomeId } from '@/finance/home';
import { entriesOf } from '@/finance/model';
import { Overview } from '@/finance/Overview';
import { TripCard } from '@/finance/TripCard';
import { UpcomingCard } from '@/finance/UpcomingCard';
import { festivalsOn, lunarOf } from '@/schedule/lunar';
import { countdowns, occurrencesOn, overdue, toDay, upcoming, type Occurrence, type Task } from '@/schedule/model';
import { kindOf, useKinds } from '@/schedule/kinds';
import { listTasks, onTasksChanged, saveDone } from '@/schedule/store';
import { syncReminders } from '@/schedule/sync';
import { TaskRow } from '@/schedule/TaskRow';
import { periodOf } from '@/summary/period';
import { SpendingChart } from '@/summary/SpendingChart';
import { spendingBars } from '@/summary/summary';
import { Press, tap } from '../motion';
import { useColors } from '@/theme';
import { Badge, Card, Divider, ErrorText, Fab, FAB_SPACE, Row, Screen, SectionTitle, TextButton, Title } from '@/ui';

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

/** Mở app là vào đây. Mỗi mục chỉ hiện vài dòng chung, chạm vào thì sang tab có đủ chi tiết. */
export default function TrangChuScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [now, setNow] = useState(() => new Date());
  const [taskError, setTaskError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setTasks(await listTasks());
      setNow(new Date());
      setTaskError(null);
    } catch {
      setTaskError('Không đọc được dữ liệu lịch.');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      refresh();
      const clock = setInterval(refresh, 30_000);
      const app = AppState.addEventListener('change', (state) => state === 'active' && refresh());
      const stopTasks = onTasksChanged((replaced) => void (replaced && refresh()));
      return () => {
        stopTasks();
        clearInterval(clock);
        app.remove();
      };
    }, [refresh]),
  );

  const toggle = async (o: Occurrence) => {
    try {
      await saveDone(o.task.id, o.day, !o.done);
      tap();
    } catch {
      setTaskError('Chưa lưu được. Hãy thử lại.');
      return;
    }
    await refresh();
    // Tích xong thì phải ngừng nhắc việc đó.
    await syncReminders().catch(() => setTaskError('Chưa đặt được lời nhắc. Hãy đóng app rồi mở lại.'));
  };

  const today = toDay(now);
  const lunar = lunarOf(today);
  const festivals = festivalsOn(today);
  const appointments = [
    ...overdue(tasks, now).filter((o) => o.day !== today),
    ...occurrencesOn(tasks, today),
    ...upcoming(tasks, now, 7).filter((o) => o.day !== today),
  ];
  const list = appointments.slice(0, 4);
  const counting = countdowns(tasks, now).slice(0, 3);
  const kinds = useKinds();
  const thisWeek = periodOf('week', now, 0, data ?? undefined);
  const week = data ? spendingBars(data.transactions, thisWeek) : [];
  const recent = data ? entriesOf(data).slice(0, 3) : [];
  const openCalendar = (day = today) => router.navigate({ pathname: '/lich', params: { ngay: day } });

  const sections: Record<HomeId, ReactNode> = {
    tasks: (
      <View>
        <SectionTitle title="Lịch đã hẹn" right={<TextButton label="Xem lịch" onPress={() => openCalendar()} />} />
        <Card>
          {list.map((o, i) => (
            <View key={`${o.task.id}-${o.day}`}>
              {i > 0 && <Divider />}
              <TaskRow o={o} day={today} now={now} onToggle={() => toggle(o)} onPress={() => openCalendar(o.day)} />
            </View>
          ))}
          {list.length === 0 && (
            <Row label="7 ngày tới không có việc nào" icon="calendar-check" color="#1E7A3C" onPress={() => openCalendar()} />
          )}
        </Card>
      </View>
    ),
    countdown: counting.length > 0 && (
      <View>
        <SectionTitle title="Đếm ngược" />
        <Card>
          {counting.map(({ task, day, left }, i) => (
            <View key={task.id}>
              {i > 0 && <Divider />}
              <Row
                label={task.title}
                icon="timer-sand"
                color={kindOf(kinds, task.kind)?.color ?? '#1B6CB0'}
                value={left === 0 ? 'Hôm nay' : left === 1 ? 'Ngày mai' : `Còn ${left} ngày`}
                onPress={() => openCalendar(day)}
              />
            </View>
          ))}
        </Card>
      </View>
    ),
    week: week.some((b) => b.amount > 0) && (
      <View>
        <SectionTitle
          title="Chi tuần này"
          right={
            <TextButton
              label="Xem tổng kết"
              onPress={() => router.navigate({ pathname: '/tong-ket', params: { kind: 'week', date: today } })}
            />
          }
        />
        <Card>
          <SpendingChart bars={week} period={thisWeek} />
        </Card>
      </View>
    ),
    trip: data && <TripCard data={data} today={today} />,
    upcoming: data && <UpcomingCard data={data} today={today} />,
    shopping: data && !!data.shopping?.length && (
      <View>
        <SectionTitle title="Cần mua" />
        <Card>
          <Row
            label={data.shopping.map((x) => x.name).join(', ')}
            icon="cart"
            color="#1B6CB0"
            value={`${data.shopping.length} món`}
            onPress={() => router.navigate({ pathname: '/tai-khoan', params: { mo: 'shopping' } })}
          />
        </Card>
      </View>
    ),
    recent: data && recent.length > 0 && (
      <View>
        <SectionTitle
          title="Vừa ghi"
          right={<TextButton label="Xem tất cả" onPress={() => router.navigate('/thu-chi')} />}
        />
        <Card>
          {recent.map((t, i) => (
            <View key={t.id}>
              {i > 0 && <Divider />}
              <EntryRow entry={t} data={data} />
            </View>
          ))}
        </Card>
      </View>
    ),
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View>
          <View style={styles.greeting}>
            <Badge {...greeting(now.getHours()).look} size={36} />
            <Title>{greeting(now.getHours()).text}</Title>
          </View>
          <Text style={[styles.date, { color: c.muted }]}>
            {WEEKDAYS[now.getDay()]}, {today.split('-').reverse().join('/')} · {lunar.day}/{lunar.month} âm lịch
          </Text>
          {festivals.length > 0 && (
            <Text style={[styles.date, { color: c.accent, fontWeight: '600' }]}>{festivals.join(', ')}</Text>
          )}
        </View>
        <ErrorText>{error ?? taskError}</ErrorText>
        {data ? <Overview data={data} /> : !error && <ActivityIndicator />}
        {data && <Shortcuts />}
        {homeItems(data).map(({ id, hidden }) => !hidden && <Fragment key={id}>{sections[id]}</Fragment>)}
      </ScrollView>
      {data && <Fab label="Ghi khoản" onPress={() => setAdding(true)} />}
      {data && adding && <EntrySheet data={data} onClose={() => setAdding(false)} />}
    </Screen>
  );
}

const SHORTCUTS = [
  { mo: 'wallets', label: 'Ví', icon: 'wallet', color: '#A65A00' },
  { mo: 'debts', label: 'Vay nợ', icon: 'handshake', color: '#6A4BB0' },
  { mo: 'events', label: 'Đi chơi', icon: 'bag-suitcase', color: '#B0306A' },
  { mo: 'shopping', label: 'Mua sắm', icon: 'cart', color: '#1B6CB0' },
] as const;

/** Lối tắt tới các trang hay mở, để không phải tìm trong tab Tài khoản. */
function Shortcuts() {
  const c = useColors();
  return (
    <Card>
      <View style={styles.shortcuts}>
        {SHORTCUTS.map(({ mo, label, icon, color }) => (
          <Press key={mo} accessibilityRole="button" onPress={() => router.navigate({ pathname: '/tai-khoan', params: { mo } })} style={styles.shortcut}>
            <Badge icon={icon} color={color} size={48} />
            <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '500', color: c.text }}>{label}</Text>
          </Press>
        ))}
      </View>
    </Card>
  );
}

const SUN = { icon: 'white-balance-sunny', color: '#C77700' } as const;
const greeting = (hour: number) =>
  hour < 11 ? { text: 'Chào buổi sáng', look: SUN }
    : hour < 14 ? { text: 'Chào buổi trưa', look: SUN }
      : hour < 18 ? { text: 'Chào buổi chiều', look: { icon: 'weather-sunset', color: '#B4532A' } as const }
        : { text: 'Chào buổi tối', look: { icon: 'weather-night', color: '#4B4BA8' } as const };

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: FAB_SPACE, gap: 12 },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shortcuts: { flexDirection: 'row', paddingVertical: 10 },
  shortcut: { flex: 1, alignItems: 'center', gap: 6 },
  date: { fontSize: 14, paddingHorizontal: 4 },
});
