import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { lookOf } from '../finance/category-look';
import { EntryRow } from '../finance/EntryRow';
import { useFinance } from '../finance/FinanceContext';
import {
  balanceAt, entriesOf, familyOf, formatVnd, toDateString, type Category, type FinanceData, type Transaction, type TransactionKind,
} from '../finance/model';
import { Press, Rolling } from '../motion';
import { DateField } from '../schedule/date-field';
import { addDays } from '../schedule/model';
import { useColors } from '../theme';
import {
  Badge, Button, Card, Divider, ErrorText, Hero, IconButton, Progress, Screen, SectionTitle, Segmented, Sheet, TAB_SPACE, TextButton, Title,
} from '../ui';
import { Donut } from './Donut';
import { daysIn, fromDateString, isDateString, isMonthly, type Period, periodOf } from './period';
import { reportHtml, sharePdf } from './pdf';
import { SpendingChart } from './SpendingChart';
import {
  averageBefore, categoryName, isPartial, recentMonths, rollUp, spendingBars, summarize, summaryText, type CategorySpend, type SpendingBar, type Summary,
} from './summary';

const KIND_NAME: Record<Period['kind'], string> = { week: 'tuần', month: 'tháng', quarter: 'quý', year: 'năm', range: 'khoảng' };
const MAX_BARS = 31; // nhiều cột hơn thì quá mảnh, không chạm được
const KINDS = [
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'quarter', label: 'Quý' },
  { value: 'year', label: 'Năm' },
  { value: 'range', label: 'Tự chọn' },
] as const;

export function SummaryScreen() {
  const c = useColors();
  const { data, error } = useFinance();
  const [failed, setFailed] = useState(false); // máy không mở được bảng gửi
  // Thông báo mở /tong-ket?kind=month&date=2026-12-01, nên kỳ đang xem nằm trên đường dẫn.
  const params = useLocalSearchParams<{ kind?: string; date?: string; from?: string }>();
  const kind: Period['kind'] = KINDS.find((k) => k.value === params.kind)?.value ?? 'week';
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

  const from = isDateString(params.from) && params.from <= date ? params.from : periodOf('month', fromDateString(date), 0, data).from;
  const period: Period = kind === 'range' ? { kind, from, to: date } : periodOf(kind, fromDateString(date), 0, data);
  const days = daysIn({ from: period.from, to: period.to < today ? period.to : today }); // kỳ đang diễn ra thì chỉ tính đến nay
  const bars = spendingBars(data.transactions, period);
  const summary = summarize(data.transactions, period, today);
  const before = `${isPartial(period, today) ? 'cùng lúc ' : ''}${KIND_NAME[kind]} trước`;
  const { previous } = summary;
  const average = kind === 'month' ? averageBefore(data.transactions, period) : null;
  const first = entriesOf(data).at(-1)?.date ?? today;
  const line = (label: string, amount: number) => (
    <>
      <Divider />
      <View style={[styles.block, styles.row]}>
        <Text style={[styles.text, styles.flex, { color: c.text }]}>{label}</Text>
        <Text style={[styles.amount, { color: c.text }]}>{formatVnd(amount)}</Text>
      </View>
    </>
  );
  const balance = (label: string, day: string) => (
    <View style={styles.flex}>
      <Text style={[styles.small, { color: c.muted }]}>{label}</Text>
      <Text style={[styles.text, { color: c.text }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatVnd(balanceAt(data, day))}
      </Text>
    </View>
  );
  const move = (offset: number) => {
    if (kind !== 'range') router.setParams({ kind, date: periodOf(kind, fromDateString(date), offset, data).from });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Tổng kết</Title>
        <Segmented
          options={KINDS}
          value={kind}
          onChange={(k) => router.setParams({ kind: k, date: today })}
        />
        {kind === 'range' ? (
          <View style={styles.range}>
            <Text style={[styles.small, { color: c.muted }]}>Từ</Text>
            <DateField
              mode="date" day={from} time="00:00" onTime={() => {}} max={new Date()}
              onDay={(day) => router.setParams({ from: day, date: day > date ? day : date })}
            />
            <Text style={[styles.small, { color: c.muted }]}>đến</Text>
            <DateField
              mode="date" day={date} time="00:00" onTime={() => {}} max={new Date()}
              onDay={(day) => router.setParams({ from: day < from ? day : from, date: day })}
            />
            {(from !== first || date !== today) && (
              <TextButton label="Từ trước đến nay" onPress={() => router.setParams({ from: first, date: today })} />
            )}
          </View>
        ) : (
          <View style={styles.period}>
            <IconButton icon="chevron-left" label={`Xem ${KIND_NAME[kind]} trước`} onPress={() => move(-1)} />
            <View style={styles.flex}>
              <Text style={[styles.periodName, { color: c.text }]}>{periodName(period)}</Text>
              {kind !== 'week' && !period.from.endsWith(kind === 'year' ? '-01-01' : '-01') && (
                <Text style={[styles.middle, { color: c.muted }]}>{dates(period)}</Text>
              )}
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
        )}

        <Hero>
          <View style={styles.block}>
            <Text style={[styles.small, styles.heroText]}>Chênh lệch (thu trừ chi)</Text>
            <Text style={[styles.total, styles.heroText]} adjustsFontSizeToFit numberOfLines={1}>
              <Rolling value={summary.net} format={formatVnd} />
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
          {line('Chi trung bình mỗi ngày', Math.round(summary.expense / Math.max(1, days)))}
          {average !== null && line('Trung bình các tháng trước', average)}
          <Divider />
          <View style={[styles.block, styles.row]}>
            {balance('Số dư đầu kỳ', previous.period.to)}
            {balance('Số dư cuối kỳ', period.to)}
          </View>
        </Card>

        {bars.length <= MAX_BARS && (summary.expense > 0 || (isMonthly(period) && summary.income > 0)) && (
          <View>
            <SectionTitle title={isMonthly(period) ? 'Thu chi theo tháng' : 'Chi theo ngày'} />
            <Card>
              <SpendingChart key={`${period.from}${period.to}`} bars={bars} period={period} />
            </Card>
          </View>
        )}

        {bars.length <= MAX_BARS && <BalanceCard data={data} bars={bars} period={period} today={today} />}

        <TrendCard transactions={data.transactions} period={period} />

        <CategoryList title="Chi theo khoản nhỏ" kind="expense" data={data} summary={summary} />
        {summary.sources.length > 0 && (
          <CategoryList title="Thu theo mục" kind="income" data={data} summary={summary} />
        )}
        {(summary.expense > 0 || summary.income > 0) && (
          <Button
            soft
            icon="share-variant"
            label="Gửi tổng kết"
            onPress={() => {
              setFailed(false);
              Share.share({ message: summaryText(periodName(period), summary, data.categories) }).catch(() => setFailed(true));
            }}
          />
        )}
        {(summary.expense > 0 || summary.income > 0) && (
          <Button
            soft
            icon="file-pdf-box"
            label="Xuất báo cáo PDF"
            onPress={() => {
              setFailed(false);
              sharePdf(reportHtml(periodName(period), data, summary, period), period.from).catch(() => setFailed(true));
            }}
          />
        )}
        <ErrorText>{failed ? 'Máy này chưa gửi được. Hãy thử lại.' : null}</ErrorText>
      </ScrollView>
    </Screen>
  );
}

/** So nhiều tháng liền nhau. Chỉ có khi xem theo tháng và đã ghi từ 2 tháng. */
function TrendCard({ transactions, period, income }: { transactions: Transaction[]; period: Period; income?: boolean }) {
  const bars = period.kind === 'month' ? recentMonths(transactions, period) : [];
  if (bars.length < 2) return null;
  return (
    <View>
      <SectionTitle title={`${bars.length} tháng gần đây`} />
      <Card>
        <SpendingChart key={period.from} income={income} bars={bars} period={{ kind: 'range', from: bars[0].from, to: period.to }} />
      </Card>
    </View>
  );
}

/** Số dư thay đổi ra sao trong kỳ, tính đến hôm nay. */
function BalanceCard({ data, bars, period, today }: { data: FinanceData; bars: SpendingBar[]; period: Period; today: string }) {
  const balances = bars.filter((b) => b.from <= today).map((b, i) => ({
    from: b.from, income: 0, amount: balanceAt(data, bars[i + 1] ? addDays(bars[i + 1].from, -1) : period.to),
  }));
  if (balances.length < 2 || balances.every((b) => b.amount === 0)) return null;
  return (
    <View>
      <SectionTitle title="Số dư" />
      <Card>
        <SpendingChart key={`${period.from}${period.to}`} balance bars={balances} period={period} />
      </Card>
    </View>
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
  const each = income ? summary.sources : summary.categories;
  const spends = rollUp(each, data.categories);
  const find = (id: string | null) => data.categories.find((x) => x.id === id);
  const nameOf = (id: string | null) => categoryName(data.categories, id, income);
  const family = new Set(picked ? familyOf(data.categories, picked) : [picked]);
  const parts = each.filter((x) => x.amount > 0 && family.has(x.categoryId)); // từng mục con trong mục đang xem
  const inside = data.transactions.filter((t) => t.kind === kind && family.has(t.categoryId));
  const entries = entriesOf(data).filter(
    (t) => 'kind' in t && t.kind === kind && family.has(t.categoryId) && period.from <= t.date && t.date <= period.to,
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
        <Sheet title={nameOf(picked)} onClose={() => setPicked(undefined)}>
          <Text style={[styles.middle, { color: c.muted }]}>{periodName(period)}</Text>
          {parts.length > 1 && (
            <Card>
              {parts.map((spend, i) => (
                <View key={spend.categoryId}>
                  {i > 0 && <Divider />}
                  <CategoryRow
                    spend={spend}
                    name={spend.categoryId === picked ? `${nameOf(picked)} (chung)` : nameOf(spend.categoryId)}
                    category={find(spend.categoryId)}
                    total={parts.reduce((sum, x) => sum + x.amount, 0)}
                    totalName={`của ${nameOf(picked)}`}
                  />
                </View>
              ))}
            </Card>
          )}
          {(!income || isMonthly(period)) && entries.length > 0 && (
            <Card>
              <SpendingChart
                income={income}
                bars={spendingBars(inside, period)}
                period={period}
              />
            </Card>
          )}
          <TrendCard income={income} transactions={inside} period={period} />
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
  const [year, month] = from.split('-');
  if (kind === 'year') return `Năm ${year}`;
  if (kind === 'quarter') return `Quý ${Math.ceil(Number(month) / 3)}/${year}`;
  if (kind === 'month') return `Tháng ${Number(month)}/${year}`;
  return dates({ from, to });
}

function dates({ from, to }: { from: string; to: string }): string {
  const [year, month, day] = from.split('-');
  const [toYear, toMonth, toDay] = to.split('-');
  return `${day}/${month}${toYear === year ? '' : `/${year}`} đến ${toDay}/${toMonth}/${toYear}`;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { paddingHorizontal: 16, paddingBottom: 40 + TAB_SPACE, gap: 12 },
  range: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 60 },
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
