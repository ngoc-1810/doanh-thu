import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, type IconName } from '../ui';
import { lookOf } from './category-look';
import { EntrySheet } from './EntrySheet';
import {
  describeEntry, formatDate, formatVnd, moneyIn, toDateString, type Entry, type FinanceData,
} from './model';

/** Một khoản đã ghi. Chạm vào để sửa hoặc xoá. hideDate: danh sách đã gom theo ngày. */
export function EntryRow({ entry: t, data, hideDate }: { entry: Entry; data: FinanceData; hideDate?: boolean }) {
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const { title, wallet } = describeEntry(data, t);

  const category = 'kind' in t ? data.categories.find((x) => x.id === t.categoryId) : undefined;
  let sign = '';
  let color = c.text;
  let look: { icon: IconName; color: string } = { icon: 'swap-horizontal', color: '#4F6470' };
  if ('person' in t) {
    sign = moneyIn(t.type) ? '+' : '-';
    look = { icon: 'handshake', color: '#6A4BB0' };
  } else if ('kind' in t && t.kind === 'income') {
    sign = '+';
    color = c.income;
    look = category ? lookOf(category) : { icon: 'cash-plus', color: '#1E7A3C' };
  } else if ('kind' in t) {
    sign = '-';
    color = c.danger;
    look = lookOf(category);
  }

  return (
    <>
      <Press
        accessibilityRole="button"
        accessibilityHint="Sửa hoặc xoá khoản này"
        onPress={() => setEditing(true)}
        style={styles.row}
      >
        <Badge {...look} />
        <View style={styles.flex}>
          <Text style={[styles.text, { color: c.text }]}>{title}</Text>
          <Text style={{ fontSize: 13, color: c.muted }} numberOfLines={1}>
            {[!hideDate && shortDate(t.date), wallet, t.note].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text style={[styles.amount, { color }]}>
          {sign}
          {formatVnd(t.amount)}
        </Text>
      </Press>
      {editing && <EntrySheet data={data} entry={t} onClose={() => setEditing(false)} />}
    </>
  );
}

/** Bỏ năm khi là năm nay, để còn chỗ cho ghi chú. */
const shortDate = (date: string) =>
  date.slice(0, 4) === toDateString(new Date()).slice(0, 4) ? formatDate(date).slice(0, 5) : formatDate(date);

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  amount: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
