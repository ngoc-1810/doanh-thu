import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MonthCalendar } from '../schedule/month-calendar';
import { summarize } from '../summary/summary';
import { periodOf } from '../summary/period';
import { useColors } from '../theme';
import { Button, Card, Divider, SectionTitle, Sheet } from '../ui';
import { EntryRow } from './EntryRow';
import { EntrySheet } from './EntrySheet';
import { entriesOf, formatDate, formatVnd, shortVnd, toDateString, type FinanceData } from './model';

/** Thu chi theo lịch tháng: dưới mỗi ngày là tổng chi, tổng thu; chạm một ngày để xem các khoản. */
export function CalendarSheet({ data, onClose }: { data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const [today] = useState(() => toDateString(new Date()));
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);
  const totalsOf = (d: string) => {
    let income = 0;
    let expense = 0;
    for (const t of data.transactions) {
      if (t.date !== d || t.unreported) continue;
      if (t.kind === 'income') income += t.amount;
      else expense += t.amount;
    }
    return { income, expense };
  };
  const mark = (d: string) => {
    const { income, expense } = totalsOf(d);
    if (!income && !expense) return null;
    const line = (sign: string, amount: number, color: string) =>
      amount > 0 && (
        <Text style={[styles.amount, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {sign}
          {shortVnd(amount)}
        </Text>
      );
    return {
      label: [expense && `chi ${formatVnd(expense)}`, income && `thu ${formatVnd(income)}`].filter(Boolean).join(', '),
      view: (
        <View style={styles.amounts}>
          {line('-', expense, c.danger)}
          {line('+', income, c.income)}
        </View>
      ),
    };
  };
  const period = periodOf('month', new Date(`${day}T00:00:00`), 0, data);
  const month = summarize(data.transactions, period);
  const chosen = totalsOf(day);
  const entries = entriesOf(data).filter((t) => t.date === day);
  const sums = (t: { income: number; expense: number }) => `Chi ${formatVnd(t.expense)}, thu ${formatVnd(t.income)}`;

  return (
    <Sheet title="Thu chi theo lịch" closeLabel="Đóng" onClose={onClose}>
      <MonthCalendar weekStart={data.weekStart} mark={mark} day={day} today={today} onPick={setDay} />
      <Text style={{ fontSize: 14, color: c.muted }}>
        {period.from.endsWith('-01') ? `Cả tháng ${Number(day.slice(5, 7))}` : `Từ ${formatDate(period.from)} đến ${formatDate(period.to)}`}: {sums(month)}.
      </Text>
      <View>
        <SectionTitle title={`Ngày ${formatDate(day)}`} />
        <Card>
          <Text style={[styles.day, { color: entries.length ? c.text : c.muted }]}>
            {entries.length ? sums(chosen) : 'Ngày này chưa ghi khoản nào.'}
          </Text>
          {entries.map((t) => (
            <View key={t.id}>
              <Divider />
              <EntryRow entry={t} data={data} hideDate />
            </View>
          ))}
        </Card>
      </View>
      {day <= today && <Button soft icon="plus" label="Ghi khoản cho ngày này" onPress={() => setAdding(true)} />}
      {adding && <EntrySheet data={data} prefill={{ date: day }} onClose={() => setAdding(false)} />}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  amounts: { width: '100%', paddingHorizontal: 1, paddingBottom: 4 },
  amount: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  day: { fontSize: 14, paddingVertical: 12 },
});
