import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { addDays } from '../schedule/model';
import { periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import { useColors } from '../theme';
import { Card, Divider, ErrorText, Fab, FAB_SPACE, IconButton, Row, Screen, SectionTitle, Title } from '../ui';
import { BudgetCard } from './BudgetCard';
import { CalendarSheet } from './CalendarSheet';
import { EntryRow } from './EntryRow';
import { EntrySheet } from './EntrySheet';
import { useFinance } from './FinanceContext';
import { entriesOf, formatDate, formatVnd, toDateString, totalBalance, type FinanceData } from './model';
import { SearchSheet } from './SearchSheet';
import { upcoming } from './upcoming';
import { WalletsCard } from './WalletsCard';

export function FinanceScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [calendar, setCalendar] = useState(false);

  if (!data) {
    return (
      <Screen>
        <View style={styles.center}>
          {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator />}
        </View>
      </Screen>
    );
  }

  const entries = entriesOf(data);
  const today = toDateString(new Date());
  const dayName = (day: string) =>
    ({ [today]: 'Hôm nay', [addDays(today, -1)]: 'Hôm qua' })[day] ?? formatDate(day);
  const spent = new Map<string, number>(); // tổng chi của từng ngày
  for (const t of data.transactions) {
    if (t.kind === 'expense') spent.set(t.date, (spent.get(t.date) ?? 0) + t.amount);
  }

  return (
    <Screen>
      <FlatList
        data={entries}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <Title>Thu chi</Title>
            <ErrorText>{error}</ErrorText>
            <View style={styles.gap}>
              <Overview data={data} />
              <WalletsCard data={data} />
            </View>
            <UpcomingCard data={data} today={today} />
            <BudgetCard data={data} />
            <SectionTitle
              title="Đã ghi"
              right={
                entries.length > 0 && (
                  <View style={styles.actions}>
                    <IconButton icon="calendar-month" label="Xem theo lịch" onPress={() => setCalendar(true)} />
                    <IconButton icon="magnify" label="Tìm, lọc" onPress={() => setSearching(true)} />
                  </View>
                )
              }
            />
            {entries.length === 0 && (
              <Card>
                <Text style={[styles.empty, { color: c.muted }]}>
                  Chưa có khoản nào. Bấm Ghi khoản để bắt đầu.
                </Text>
              </Card>
            )}
          </>
        }
        renderItem={({ item, index }) => {
          const first = entries[index - 1]?.date !== item.date;
          const last = entries[index + 1]?.date !== item.date;
          return (
            <>
              {first && (
                <View style={styles.day}>
                  <Text accessibilityRole="header" style={[styles.dayText, { color: c.text }]}>{dayName(item.date)}</Text>
                  {spent.has(item.date) && (
                    <Text style={{ fontSize: 14, color: c.muted }}>Chi {formatVnd(spent.get(item.date)!)}</Text>
                  )}
                </View>
              )}
              <View style={[styles.entry, { backgroundColor: c.card }, first && styles.first, last && styles.last]}>
                {!first && <Divider />}
                <EntryRow entry={item} data={data} hideDate />
              </View>
            </>
          );
        }}
      />
      <Fab label="Ghi khoản" onPress={() => setAdding(true)} />
      {searching && <SearchSheet data={data} onClose={() => setSearching(false)} />}
      {calendar && <CalendarSheet data={data} onClose={() => setCalendar(false)} />}
      {adding && <EntrySheet data={data} initialKind="expense" onClose={() => setAdding(false)} />}
    </Screen>
  );
}

/** Khoản sắp tới hạn trong 7 ngày. Không có gì thì không hiện. */
function UpcomingCard({ data, today }: { data: FinanceData; today: string }) {
  const items = upcoming(data, today);
  if (items.length === 0) return null;
  return (
    <>
      <SectionTitle title="Sắp tới" />
      <Card>
        {items.map((x, i) => (
          <View key={x.id}>
            {i > 0 && <Divider />}
            <Row
              label={x.title}
              icon={x.date < today ? 'alert' : 'calendar-clock'}
              color={x.date < today ? '#A8432F' : '#1B6CB0'}
              value={`${x.date < today ? 'Quá hẹn' : formatDate(x.date).slice(0, 5)} · ${x.income ? '+' : '-'}${formatVnd(x.amount)}`}
              onPress={() => router.navigate('/tai-khoan')}
            />
          </View>
        ))}
      </Card>
    </>
  );
}

/** Tổng tiền và thu chi tháng này. Chạm để sang Tổng kết. */
function Overview({ data }: { data: FinanceData }) {
  const c = useColors();
  const total = totalBalance(data);
  const month = summarize(data.transactions, periodOf('month', new Date()));
  const figure = (label: string, value: number, color: string) => (
    <View style={styles.flex}>
      <Text style={{ fontSize: 14, color: c.muted }}>{label}</Text>
      <Text style={[styles.figure, { color }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatVnd(value)}
      </Text>
    </View>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Xem tổng kết tháng này"
      onPress={() =>
        router.navigate({ pathname: '/tong-ket', params: { kind: 'month', date: toDateString(new Date()) } })
      }
    >
      <Card>
        <View style={styles.block}>
          <Text style={{ fontSize: 14, color: c.muted }}>Tổng tiền hiện có</Text>
          <Text
            style={[styles.total, { color: total < 0 ? c.danger : c.text }]}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {formatVnd(total)}
          </Text>
        </View>
        <Divider />
        <View style={[styles.block, styles.month]}>
          {figure('Chi tháng này', month.expense, c.danger)}
          {figure('Thu tháng này', month.income, c.income)}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: FAB_SPACE },
  gap: { gap: 12 },
  actions: { flexDirection: 'row' },
  total: { fontSize: 32, fontWeight: '700' },
  block: { paddingVertical: 12, gap: 2 },
  month: { flexDirection: 'row', gap: 16 },
  day: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, paddingTop: 12, paddingBottom: 6 },
  dayText: { fontSize: 15, fontWeight: '600' },
  figure: { fontSize: 19, fontWeight: '700' },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  entry: { paddingHorizontal: 16 },
  first: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 4 },
  last: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16, paddingBottom: 4 },
});
