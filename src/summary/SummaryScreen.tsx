import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import { dark, light } from '../finance/FinanceScreen';
import { formatVnd, toDateString, type Category } from '../finance/model';
import { requestNotificationPermission } from '../notifications';
import { fromDateString, isDateString, type Period, type PeriodKind, periodOf } from './period';
import { REMINDER_HOUR } from './reminders';
import { syncReminders } from './schedule';
import { summarize, type CategorySpend } from './summary';

const KIND_NAME: Record<PeriodKind, string> = { week: 'tuần', month: 'tháng' };

export function SummaryScreen() {
  const styles = useStyles();
  const { data, error } = useFinance();
  // Thông báo mở /tong-ket?kind=month&date=2026-12-01, nên kỳ đang xem nằm trên đường dẫn.
  const params = useLocalSearchParams<{ kind?: string; date?: string }>();
  const kind: PeriodKind = params.kind === 'month' ? 'month' : 'week';
  const today = toDateString(new Date());
  const date = isDateString(params.date) ? params.date : today;

  if (!data) {
    return (
      <View style={styles.center}>
        {error ? <Text style={styles.error}>{error}</Text> : <ActivityIndicator />}
      </View>
    );
  }

  const period = periodOf(kind, fromDateString(date));
  const summary = summarize(data.transactions, period);
  const { previous } = summary;
  const move = (offset: number) =>
    router.setParams({ kind, date: periodOf(kind, fromDateString(date), offset).from });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.row}>
        {(['week', 'month'] as const).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="radio"
            accessibilityState={{ checked: k === kind }}
            onPress={() => router.setParams({ kind: k, date: today })}
            style={[styles.chip, k === kind && styles.chipSelected]}
          >
            <Text style={[styles.text, k === kind && styles.onAccent]}>Theo {KIND_NAME[k]}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.row}>
        <Arrow label="‹" hint={`Xem ${KIND_NAME[kind]} trước`} onPress={() => move(-1)} />
        <View style={styles.flex}>
          <Text style={[styles.heading, styles.middle]}>{periodName(period)}</Text>
          {period.from <= today && today <= period.to && (
            <Text style={[styles.muted, styles.middle]}>Đang diễn ra, số liệu tính đến nay</Text>
          )}
        </View>
        <Arrow
          label="›"
          hint={`Xem ${KIND_NAME[kind]} sau`}
          onPress={() => move(1)}
          disabled={period.to >= today}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.muted}>Chênh lệch (thu trừ chi)</Text>
        <Text style={[styles.total, summary.net < 0 && styles.negative]}>
          {formatVnd(summary.net)}
        </Text>
        <Figure label="Tổng thu" now={summary.income} before={previous.income} kind={kind} />
        <Figure label="Tổng chi" now={summary.expense} before={previous.expense} kind={kind} />
        <Text style={styles.muted}>
          Chênh lệch {KIND_NAME[kind]} trước: {formatVnd(previous.net)}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Chi theo khoản nhỏ</Text>
        {summary.categories.length === 0 && (
          <Text style={styles.muted}>Chưa có khoản chi nào.</Text>
        )}
        {summary.categories.map((c) => (
          <CategoryRow
            key={c.categoryId}
            spend={c}
            name={categoryName(data.categories, c.categoryId)}
            total={summary.expense}
            kind={kind}
          />
        ))}
      </View>

      <ReminderCard />
    </ScrollView>
  );
}

function Figure(props: { label: string; now: number; before: number; kind: PeriodKind }) {
  const styles = useStyles();
  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.text, styles.flex]}>{props.label}</Text>
        <Text style={styles.amount}>{formatVnd(props.now)}</Text>
      </View>
      <Text style={styles.muted}>{compare(props.now, props.before, props.kind)}</Text>
    </View>
  );
}

function CategoryRow(props: {
  spend: CategorySpend;
  name: string;
  total: number;
  kind: PeriodKind;
}) {
  const styles = useStyles();
  const { amount, previous } = props.spend;
  const percent = props.total ? Math.round((amount / props.total) * 100) : 0;
  return (
    <View style={styles.category}>
      <View style={styles.row}>
        <Text style={[styles.text, styles.flex]}>{props.name}</Text>
        <Text style={styles.amount}>{formatVnd(amount)}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, { width: `${percent}%` }]} />
      </View>
      <Text style={styles.muted}>
        {percent}% tổng chi. {compare(amount, previous, props.kind)}
      </Text>
    </View>
  );
}

function ReminderCard() {
  const styles = useStyles();
  const { data } = useFinance();
  const [message, setMessage] = useState<string | null>(null);

  const enable = async () => {
    try {
      if (!(await requestNotificationPermission())) {
        setMessage('Thông báo đang tắt. Hãy bật cho app này trong phần Cài đặt của điện thoại.');
        return;
      }
      await syncReminders(data?.transactions ?? []);
      setMessage('Đã bật thông báo tổng kết.');
    } catch {
      setMessage('Chưa bật được thông báo. Hãy thử lại.');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Thông báo tổng kết</Text>
      <Text style={styles.text}>
        Gửi lúc {REMINDER_HOUR} giờ Chủ nhật và {REMINDER_HOUR} giờ ngày cuối tháng.
      </Text>
      <Pressable accessibilityRole="button" onPress={enable} style={styles.button}>
        <Text style={[styles.text, styles.onAccent]}>Bật thông báo</Text>
      </Pressable>
      {message && (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {message}
        </Text>
      )}
    </View>
  );
}

function Arrow(props: { label: string; hint: string; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.hint}
      accessibilityState={{ disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.arrow, props.disabled && styles.disabled]}
    >
      <Text style={styles.arrowText}>{props.label}</Text>
    </Pressable>
  );
}

function compare(now: number, before: number, kind: PeriodKind): string {
  const name = KIND_NAME[kind];
  if (now === before) return `Bằng ${name} trước.`;
  const change = formatVnd(Math.abs(now - before));
  return now > before ? `Nhiều hơn ${name} trước ${change}.` : `Ít hơn ${name} trước ${change}.`;
}

function periodName({ kind, from, to }: Period): string {
  const [year, month, day] = from.split('-');
  if (kind === 'month') return `Tháng ${Number(month)}/${year}`;
  const [toYear, toMonth, toDay] = to.split('-');
  return `${day}/${month} đến ${toDay}/${toMonth}/${toYear}`;
}

function categoryName(categories: Category[], id: string | null): string {
  return categories.find((c) => c.id === id)?.name ?? 'Khoản đã xóa';
}

const createStyles = (c: typeof light) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
    content: { padding: 16, paddingBottom: 40, gap: 16 },
    card: { backgroundColor: c.card, borderRadius: 12, padding: 16, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    flex: { flex: 1 },
    middle: { textAlign: 'center' },
    heading: { fontSize: 18, fontWeight: '600', color: c.text },
    text: { fontSize: 16, color: c.text },
    muted: { fontSize: 14, color: c.muted },
    amount: { fontSize: 16, fontWeight: '600', color: c.text },
    total: { fontSize: 32, fontWeight: '700', color: c.text },
    negative: { color: c.danger },
    error: { fontSize: 15, color: c.danger },
    category: { gap: 4 },
    track: { height: 8, borderRadius: 4, backgroundColor: c.background, overflow: 'hidden' },
    bar: { height: 8, borderRadius: 4, backgroundColor: c.accent },
    chip: {
      borderWidth: 1, borderColor: c.border, borderRadius: 22, paddingHorizontal: 16,
      minHeight: 44, justifyContent: 'center',
    },
    chipSelected: { backgroundColor: c.accent, borderColor: c.accent },
    onAccent: { color: c.onAccent, fontWeight: '600' },
    button: {
      backgroundColor: c.accent, borderRadius: 8, minHeight: 48, alignItems: 'center',
      justifyContent: 'center',
    },
    arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    arrowText: { fontSize: 32, color: c.accent },
    disabled: { opacity: 0.3 },
  });

const lightStyles = createStyles(light);
const darkStyles = createStyles(dark);

function useStyles() {
  return useColorScheme() === 'dark' ? darkStyles : lightStyles;
}
