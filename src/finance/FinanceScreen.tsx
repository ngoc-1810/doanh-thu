import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';

import { addDays } from '../schedule/model';
import { useColors } from '../theme';
import { CARD_RADIUS, Card, Divider, ErrorText, Fab, FAB_SPACE, IconButton, Screen, SectionTitle, Title } from '../ui';
import { BudgetCard } from './BudgetCard';
import { CalendarSheet } from './CalendarSheet';
import { EntryRow } from './EntryRow';
import { EntrySheet } from './EntrySheet';
import { useFinance } from './FinanceContext';
import { entriesOf, formatDate, formatVnd, toDateString } from './model';
import { Overview } from './Overview';
import { SearchSheet } from './SearchSheet';
import { WalletsCard } from './WalletsCard';

export function FinanceScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  const [picking, setPicking] = useState(false);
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
    if (t.kind === 'expense' && !t.unreported) spent.set(t.date, (spent.get(t.date) ?? 0) + t.amount);
  }

  return (
    <Screen>
      <FlatList
        data={entries}
        keyExtractor={(t) => t.id}
        windowSize={9}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <Title>Thu chi</Title>
            <ErrorText>{error}</ErrorText>
            <View style={styles.gap}>
              <Overview data={data} />
              <WalletsCard data={data} />
            </View>
            <BudgetCard data={data} />
            <SectionTitle
              title="Đã ghi"
              right={
                entries.length > 0 && (
                  <View style={styles.actions}>
                    <IconButton icon="checkbox-multiple-marked-outline" label="Chọn nhiều khoản" onPress={() => setPicking(true)} />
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
      {picking && <SearchSheet picking data={data} onClose={() => setPicking(false)} />}
      {searching && <SearchSheet data={data} onClose={() => setSearching(false)} />}
      {calendar && <CalendarSheet data={data} onClose={() => setCalendar(false)} />}
      {adding && <EntrySheet data={data} onClose={() => setAdding(false)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: FAB_SPACE },
  gap: { gap: 12 },
  actions: { flexDirection: 'row' },
  day: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, paddingTop: 12, paddingBottom: 6 },
  dayText: { fontSize: 14, fontWeight: '600' },
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  entry: { paddingHorizontal: 16 },
  first: { borderTopLeftRadius: CARD_RADIUS, borderTopRightRadius: CARD_RADIUS, borderCurve: 'continuous', paddingTop: 4 },
  last: { borderBottomLeftRadius: CARD_RADIUS, borderBottomRightRadius: CARD_RADIUS, borderCurve: 'continuous', paddingBottom: 4 },
});
