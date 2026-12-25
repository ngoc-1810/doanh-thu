import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';

import { periodOf } from '../summary/period';
import { summarize } from '../summary/summary';
import { useColors } from '../theme';
import { Card, Divider, ErrorText, Fab, FAB_SPACE, Screen, SectionTitle, TextButton } from '../ui';
import { BudgetCard } from './BudgetCard';
import { CalendarSheet } from './CalendarSheet';
import { EntryRow } from './EntryRow';
import { EntrySheet } from './EntrySheet';
import { useFinance } from './FinanceContext';
import { entriesOf, formatVnd, toDateString, totalBalance, type FinanceData } from './model';
import { SearchSheet } from './SearchSheet';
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

  const total = totalBalance(data);
  const entries = entriesOf(data);

  return (
    <Screen>
      <FlatList
        data={entries}
        keyExtractor={(t) => t.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            <Text
              style={[styles.total, { color: total < 0 ? c.danger : c.text }]}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {formatVnd(total)}
            </Text>
            <Text style={{ fontSize: 15, color: c.muted }}>Tổng tiền hiện có</Text>
            <View style={styles.gap}>
              <ErrorText>{error}</ErrorText>
            </View>
            <WalletsCard data={data} />
            <ThisMonth data={data} />
            <BudgetCard data={data} />
            <SectionTitle
              title="Đã ghi"
              right={
                entries.length > 0 && (
                  <View style={styles.actions}>
                    <TextButton label="Xem theo lịch" onPress={() => setCalendar(true)} />
                    <TextButton label="Tìm, lọc" onPress={() => setSearching(true)} />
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
        renderItem={({ item, index }) => (
          <View
            style={[
              styles.entry,
              { backgroundColor: c.card },
              index === 0 && styles.first,
              index === entries.length - 1 && styles.last,
            ]}
          >
            {index > 0 && <Divider />}
            <EntryRow entry={item} data={data} />
          </View>
        )}
      />
      <Fab label="Ghi khoản" onPress={() => setAdding(true)} />
      {searching && <SearchSheet data={data} onClose={() => setSearching(false)} />}
      {calendar && <CalendarSheet data={data} onClose={() => setCalendar(false)} />}
      {adding && <EntrySheet data={data} initialKind="expense" onClose={() => setAdding(false)} />}
    </Screen>
  );
}

function ThisMonth({ data }: { data: FinanceData }) {
  const c = useColors();
  const month = summarize(data.transactions, periodOf('month', new Date()));
  const figure = (label: string, value: number, color: string) => (
    <View style={[styles.flex, { alignItems: 'center' }]}>
      <Text style={{ fontSize: 14, color: c.muted }}>{label}</Text>
      <Text style={[styles.figure, { color }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatVnd(value)}
      </Text>
    </View>
  );
  return (
    <>
      <SectionTitle
        title="Tháng này"
        right={
          <TextButton
            label="Xem tổng kết"
            onPress={() =>
              router.navigate({
                pathname: '/tong-ket',
                params: { kind: 'month', date: toDateString(new Date()) },
              })
            }
          />
        }
      />
      <Card>
        <View style={styles.month}>
          {figure('Tổng chi', month.expense, c.danger)}
          <View style={{ width: 1, backgroundColor: c.line }} />
          {figure('Tổng thu', month.income, c.income)}
        </View>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: FAB_SPACE },
  gap: { paddingVertical: 6 },
  actions: { flexDirection: 'row', gap: 16 },
  total: { fontSize: 36, fontWeight: '700' },
  month: { flexDirection: 'row', gap: 8, paddingVertical: 8 },
  figure: { fontSize: 19, fontWeight: '700' },
  empty: { fontSize: 15, paddingVertical: 16, textAlign: 'center' },
  entry: { paddingHorizontal: 16 },
  first: { borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingTop: 4 },
  last: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16, paddingBottom: 4 },
});
