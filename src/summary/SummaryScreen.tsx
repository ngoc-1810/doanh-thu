import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { lookOf } from '../finance/category-look';
import { EntryRow } from '../finance/EntryRow';
import { useFinance } from '../finance/FinanceContext';
import {
  balanceAt, entriesOf, formatVnd, toDateString, type Category, type FinanceData, type TransactionKind,
} from '../finance/model';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, Card, Divider, ErrorText, Hero, IconButton, Progress, Screen, SectionTitle, Segmented, Sheet, TAB_SPACE, Title } from '../ui';
import { Donut } from './Donut';
import { fromDateString, isDateString, isMonthly, type Period, type PeriodKind, periodOf } from './period';
import { SpendingChart } from './SpendingChart';
import { isPartial, spendingBars, summarize, type CategorySpend, type Summary } from './summary';

const KIND_NAME: Record<PeriodKind, string> = { week: 'tuần', month: 'tháng', quarter: 'quý', year: 'năm' };
const KINDS = [
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'quarter', label: 'Quý' },
  { value: 'year', label: 'Năm' },
] as const;

export function SummaryScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  // Thông báo mở /tong-ket?kind=month&date=2026-12-01, nên kỳ đang xem nằm trên đường dẫn.
  const params = useLocalSearchParams<{ kind?: string; date?: string }>();
  const kind: PeriodKind = KINDS.find((k) => k.value === params.kind)?.value ?? 'week';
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
  const summary = summarize(data.transactions, period, today);
  const before = `${isPartial(period, today) ? 'cùng lúc ' : ''}${KIND_NAME[kind]} trước`;
  const { previous } = summary;
  const balance = (label: string, day: string) => (
    <View style={styles.flex}>
      <Text style={[styles.small, { color: c.muted }]}>{label}</Text>
      <Text style={[styles.text, { color: c.text }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatVnd(balanceAt(data, day))}
      </Text>
    </View>
  );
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

        <Hero>
          <View style={styles.block}>
            <Text style={[styles.small, styles.heroText]}>Chênh lệch (thu trừ chi)</Text>
            <Text style={[styles.total, styles.heroText]} adjustsFontSizeToFit numberOfLines={1}>
              {formatVnd(summary.net)}
            </Text>
            <Text style={[styles.small, styles.heroText]}>
              {capitalize(before)}: {formatVnd(previous.net)}
            </Text>
          </View>
        </Hero>
        <Card>
          <Figure label="Tổng thu" color={c.income} now={summary.income} before={previous.income} than={before} />
          <Divider />
          <Figure label="Tổng chi" color={c.danger} now={summary.expense} before={previous.expense} than={before} />
          <Divider />
          <View style={[styles.block, styles.row]}>
            {balance('Số dư đầu kỳ', previous.period.to)}
            {balance('Số dư cuối kỳ', period.to)}
          </View>
        </Card>

        {(summary.expense > 0 || (isMonthly(kind) && summary.income > 0)) && (
          <View>
            <SectionTitle title={isMonthly(kind) ? 'Thu chi theo tháng' : 'Chi theo ngày'} />
            <Card>
              <SpendingChart key={period.from} bars={spendingBars(data.transactions, period)} kind={kind} />
            </Card>
          </View>
        )}

        <CategoryList title="Chi theo khoản nhỏ" kind="expense" data={data} summary={summary} />
        {summary.sources.length > 0 && (
          <CategoryList title="Thu theo mục" kind="income" data={data} summary={summary} />
        )}
      </ScrollView>
    </Screen>
  );
}

function Figure(props: { label: string; color: string; now: number; before: number; than: string }) {
  const c = useColors();
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <Text style={[styles.text, styles.flex, { color: c.text }]}>{props.label}</Text>
        <Text style={[styles.amount, { color: props.color }]}>{formatVnd(props.now)}</Text>
      </View>
      <Text style={[styles.small, { color: c.muted }]}>{capitalize(change(props.now, props.before))} so với {props.than}</Text>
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
        {spends.length > 1 && (
          <>
            <Donut
              key={period.from}
              title={income ? 'Tổng thu' : 'Tổng chi'}
              items={spends.map((x) => ({ name: nameOf(x.categoryId), amount: x.amount, color: lookOf(find(x.categoryId)).color }))}
            />
            <Divider />
          </>
        )}
        {spends.map((spend, i) => (
          <View key={spend.categoryId}>
            {i > 0 && <Divider />}
            <Press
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
              />
            </Press>
          </View>
        ))}
      </Card>
      {picked !== undefined && (
        <Sheet title={nameOf(picked)} closeLabel="Đóng" onClose={() => setPicked(undefined)}>
          <Text style={[styles.middle, { color: c.muted }]}>{periodName(period)}</Text>
          {!income && entries.length > 0 && (
            <Card>
              <SpendingChart
                bars={spendingBars(data.transactions.filter((t) => t.categoryId === picked), period)}
                kind={period.kind}
              />
            </Card>
          )}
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
        <Progress ratio={percent / 100} color={look.color} />
        <Text style={[styles.small, { color: c.muted }]}>
          {percent}% {props.totalName} · {change(amount, previous)}
        </Text>
      </View>
    </View>
  );
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1);

function change(now: number, before: number): string {
  if (now === before) return 'không đổi';
  return `${now > before ? 'tăng' : 'giảm'} ${formatVnd(Math.abs(now - before))}`;
}

function periodName({ kind, from, to }: Period): string {
  const [year, month, day] = from.split('-');
  if (kind === 'year') return `Năm ${year}`;
  if (kind === 'quarter') return `Quý ${Math.ceil(Number(month) / 3)}/${year}`;
  if (kind === 'month') return `Tháng ${Number(month)}/${year}`;
  const [toYear, toMonth, toDay] = to.split('-');
  return `${day}/${month} đến ${toDay}/${toMonth}/${toYear}`;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: 40 + TAB_SPACE, gap: 12 },
  period: { flexDirection: 'row', alignItems: 'center', minHeight: 60 },
  periodName: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  middle: { fontSize: 14, textAlign: 'center' },
  block: { paddingVertical: 12, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { fontSize: 16, fontWeight: '600' },
  small: { fontSize: 14 },
  amount: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  total: { fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  heroText: { color: '#fff' },
  empty: { fontSize: 14, textAlign: 'center', paddingVertical: 16 },
  category: { paddingVertical: 12 },
  categoryBody: { gap: 6 },
});
