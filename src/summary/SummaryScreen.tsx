import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { lookOf } from '../finance/category-look';
import { EntryRow } from '../finance/EntryRow';
import { useFinance } from '../finance/FinanceContext';
import {
  entriesOf, formatVnd, toDateString, type Category, type FinanceData, type TransactionKind,
} from '../finance/model';
import { requestNotificationPermission } from '../notifications';
import { useColors } from '../theme';
import { Badge, Button, Card, Divider, ErrorText, IconButton, Screen, SectionTitle, Segmented, Sheet, Title } from '../ui';
import { fromDateString, isDateString, type Period, type PeriodKind, periodOf } from './period';
import { REMINDER_HOUR } from './reminders';
import { syncReminders } from './schedule';
import { SpendingChart } from './SpendingChart';
import { spendingBars, summarize, type CategorySpend, type Summary } from './summary';

const KIND_NAME: Record<PeriodKind, string> = { week: 'tuần', month: 'tháng', year: 'năm' };
const KINDS = [
  { value: 'week', label: 'Theo tuần' },
  { value: 'month', label: 'Theo tháng' },
  { value: 'year', label: 'Theo năm' },
] as const;

export function SummaryScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  // Thông báo mở /tong-ket?kind=month&date=2026-12-01, nên kỳ đang xem nằm trên đường dẫn.
  const params = useLocalSearchParams<{ kind?: string; date?: string }>();
  const kind: PeriodKind = params.kind === 'month' || params.kind === 'year' ? params.kind : 'week';
  const today = toDateString(new Date());
  const date = isDateString(params.date) ? params.date : today;

  if (!data) {
    return (
      <Screen>
        <View style={styles.center}>
          {error ? <ErrorText>{error}</ErrorText> : <ActivityIndicator />}
        </View>
      </Screen>
    );
  }

  const period = periodOf(kind, fromDateString(date));
  const summary = summarize(data.transactions, period);
  const { previous } = summary;
  const move = (offset: number) =>
    router.setParams({ kind, date: periodOf(kind, fromDateString(date), offset).from });

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Tổng kết</Title>
        <Segmented
          options={KINDS}
          value={kind}
          onChange={(k) => router.setParams({ kind: k, date: today })}
        />
        <View style={styles.period}>
          <IconButton icon="chevron-left" label={`Xem ${KIND_NAME[kind]} trước`} onPress={() => move(-1)} />
          <View style={styles.flex}>
            <Text style={[styles.periodName, { color: c.text }]}>{periodName(period)}</Text>
            {period.from <= today && today <= period.to && (
              <Text style={[styles.middle, { color: c.muted }]}>Đang diễn ra, số liệu tính đến nay</Text>
            )}
          </View>
          <IconButton
            icon="chevron-right"
            label={`Xem ${KIND_NAME[kind]} sau`}
            onPress={() => move(1)}
            disabled={period.to >= today}
          />
        </View>

        <Card>
          <View style={styles.block}>
            <Text style={[styles.small, { color: c.muted }]}>Chênh lệch (thu trừ chi)</Text>
            <Text
              style={[styles.total, { color: summary.net < 0 ? c.danger : c.text }]}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {formatVnd(summary.net)}
            </Text>
            <Text style={[styles.small, { color: c.muted }]}>
              {capitalize(KIND_NAME[kind])} trước: {formatVnd(previous.net)}
            </Text>
          </View>
          <Divider />
          <Figure label="Tổng thu" color={c.income} now={summary.income} before={previous.income} kind={kind} />
          <Divider />
          <Figure label="Tổng chi" color={c.danger} now={summary.expense} before={previous.expense} kind={kind} />
        </Card>

        {summary.expense > 0 && (
          <View>
            <SectionTitle title={kind === 'year' ? 'Chi theo tháng' : 'Chi theo ngày'} />
            <Card>
              <SpendingChart key={period.from} bars={spendingBars(data.transactions, period)} kind={kind} />
            </Card>
          </View>
        )}

        <CategoryList title="Chi theo khoản nhỏ" kind="expense" data={data} summary={summary} />
        {summary.sources.length > 0 && (
          <CategoryList title="Thu theo mục" kind="income" data={data} summary={summary} />
        )}

        <ReminderCard />
      </ScrollView>
    </Screen>
  );
}

function Figure(props: { label: string; color: string; now: number; before: number; kind: PeriodKind }) {
  const c = useColors();
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <Text style={[styles.text, styles.flex, { color: c.text }]}>{props.label}</Text>
        <Text style={[styles.amount, { color: props.color }]}>{formatVnd(props.now)}</Text>
      </View>
      <Text style={[styles.small, { color: c.muted }]}>{compare(props.now, props.before, props.kind)}</Text>
    </View>
  );
}

/** Các mục chi hoặc thu trong kỳ. Chạm một mục để xem các khoản bên trong. */
function CategoryList(props: { title: string; kind: TransactionKind; data: FinanceData; summary: Summary }) {
  const c = useColors();
  const { data, kind, summary } = props;
  const { period } = summary;
  const [picked, setPicked] = useState<string | null | undefined>(undefined); // null là khoản thu không chọn mục
  const income = kind === 'income';
  const spends = income ? summary.sources : summary.categories;
  const find = (id: string | null) => data.categories.find((x) => x.id === id);
  const nameOf = (id: string | null) => find(id)?.name ?? (income ? 'Chưa chọn mục' : 'Khoản đã xóa');
  const entries = entriesOf(data).filter(
    (t) => 'kind' in t && t.kind === kind && t.categoryId === picked && period.from <= t.date && t.date <= period.to,
  );
  return (
    <View>
      <SectionTitle title={props.title} />
      <Card>
        {spends.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Chưa có khoản chi nào.</Text>}
        {spends.map((spend, i) => (
          <View key={spend.categoryId}>
            {i > 0 && <Divider />}
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Xem các khoản"
              onPress={() => setPicked(spend.categoryId)}
            >
              <CategoryRow
                spend={spend}
                name={nameOf(spend.categoryId)}
                category={find(spend.categoryId)}
                total={income ? summary.income : summary.expense}
                totalName={income ? 'tổng thu' : 'tổng chi'}
                kind={period.kind}
              />
            </Pressable>
          </View>
        ))}
      </Card>
      {picked !== undefined && (
        <Sheet title={nameOf(picked)} closeLabel="Đóng" onClose={() => setPicked(undefined)}>
          <Text style={[styles.middle, { color: c.muted }]}>{periodName(period)}</Text>
          <Card>
            {entries.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Kỳ này chưa có khoản nào.</Text>}
            {entries.map((t, i) => (
              <View key={t.id}>
                {i > 0 && <Divider />}
                <EntryRow entry={t} data={data} />
              </View>
            ))}
          </Card>
        </Sheet>
      )}
    </View>
  );
}

function CategoryRow(props: {
  spend: CategorySpend;
  name: string;
  category: Category | undefined;
  total: number;
  totalName: string;
  kind: PeriodKind;
}) {
  const c = useColors();
  const { amount, previous } = props.spend;
  const look = lookOf(props.category);
  const percent = props.total ? Math.round((amount / props.total) * 100) : 0;
  return (
    <View style={[styles.row, styles.category]}>
      <Badge {...look} />
      <View style={[styles.flex, styles.categoryBody]}>
        <View style={styles.row}>
          <Text style={[styles.text, styles.flex, { color: c.text }]}>
            {props.name}
          </Text>
          <Text style={[styles.amount, { color: c.text }]}>{formatVnd(amount)}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: c.field }]}>
          <View style={[styles.bar, { width: `${percent}%`, backgroundColor: look.color }]} />
        </View>
        <Text style={[styles.small, { color: c.muted }]}>
          {percent}% {props.totalName}. {compare(amount, previous, props.kind)}
        </Text>
      </View>
    </View>
  );
}

function ReminderCard() {
  const c = useColors();
  const { data } = useFinance();
  const [message, setMessage] = useState<string | null>(null);

  const enable = async () => {
    try {
      if (!(await requestNotificationPermission())) {
        setMessage('Thông báo đang tắt. Hãy bật cho app này trong phần Cài đặt của điện thoại.');
        return;
      }
      await syncReminders(data?.transactions ?? [], data?.debts);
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
            Gửi lúc {REMINDER_HOUR} giờ Chủ nhật và {REMINDER_HOUR} giờ ngày cuối tháng.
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

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

function compare(now: number, before: number, kind: PeriodKind): string {
  const name = KIND_NAME[kind];
  if (now === before) return `Bằng ${name} trước.`;
  const change = formatVnd(Math.abs(now - before));
  return now > before ? `Nhiều hơn ${name} trước ${change}.` : `Ít hơn ${name} trước ${change}.`;
}

function periodName({ kind, from, to }: Period): string {
  const [year, month, day] = from.split('-');
  if (kind === 'year') return `Năm ${year}`;
  if (kind === 'month') return `Tháng ${Number(month)}/${year}`;
  const [toYear, toMonth, toDay] = to.split('-');
  return `${day}/${month} đến ${toDay}/${toMonth}/${toYear}`;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  period: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  periodName: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  middle: { fontSize: 14, textAlign: 'center' },
  block: { paddingVertical: 12, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14 },
  amount: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  total: { fontSize: 32, fontWeight: '700' },
  empty: { fontSize: 15, textAlign: 'center', paddingVertical: 16 },
  category: { paddingVertical: 12 },
  categoryBody: { gap: 6 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4 },
  reminder: { paddingVertical: 12, gap: 12 },
  reminderText: { fontSize: 15 },
});
