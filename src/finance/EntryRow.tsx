import { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Press, tap } from '../motion';
import { SwipeToDelete } from '../SwipeToDelete';
import { useColors } from '../theme';
import { Badge, Icon, type IconName } from '../ui';
import { lookOf } from './category-look';
import { EntrySheet } from './EntrySheet';
import { useFinance } from './FinanceContext';
import {
  deleteEntries, describeEntry, formatDate, formatVnd, moneyIn, toDateString, type Entry, type FinanceData,
} from './model';

type Props = { entry: Entry; data: FinanceData; hideDate?: boolean; selected?: boolean; onSelect?: (id: string) => void };

/**
 * Một khoản đã ghi. Chạm vào để sửa hoặc xoá. hideDate: danh sách đã gom theo ngày.
 * selected khác undefined: đang chọn nhiều khoản, chạm là gọi onSelect.
 * Danh sách có thể dài hàng nghìn dòng, nên chỉ vẽ lại khi chính khoản này, khoản nhỏ hoặc ví đổi.
 */
export const EntryRow = memo(EntryRowView, (a, b) =>
  a.entry === b.entry && a.hideDate === b.hideDate && a.selected === b.selected && a.data.categories === b.data.categories && a.data.banks === b.data.banks);

/** Bảng sửa đọc dữ liệu mới nhất, vì `data` của dòng có thể đã cũ. */
function EditSheet({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  return <EntrySheet data={useFinance().data!} entry={entry} onClose={onClose} />;
}

/** Xoá sau khi vuốt. Tách riêng như EditSheet, để dòng không phải vẽ lại mỗi khi dữ liệu đổi. */
function Remove({ id }: { id: string }) {
  const { update } = useFinance();
  useEffect(() => {
    update((d) => deleteEntries(d, new Set([id])));
    tap();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

function EntryRowView({ entry: t, data, hideDate, selected, onSelect }: Props) {
  const c = useColors();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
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

  const row = (
    <Press
      {...(selected === undefined
        ? { accessibilityRole: 'button', accessibilityHint: 'Sửa hoặc xoá khoản này', onPress: () => setEditing(true) }
        : { accessibilityRole: 'checkbox', 'aria-checked': selected, onPress: () => onSelect?.(t.id) })}
      style={styles.row}
    >
      {selected !== undefined && (
        <Icon name={selected ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} color={selected ? c.accent : c.muted} />
      )}
      <Badge {...look} />
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.text, { color: c.text }]}>{title}</Text>
        <Text style={{ fontSize: 14, color: c.muted }} numberOfLines={1}>
          {[!hideDate && shortDate(t.date), wallet, 'kind' in t && t.unreported && 'Không tính', 'kind' in t && t.photo && 'Có ảnh', t.note, 'kind' in t && t.place].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Text style={[styles.amount, { color }]}>
        {sign}
        {formatVnd(t.amount)}
      </Text>
    </Press>
  );
  return (
    <>
      {selected === undefined ? <SwipeToDelete onDelete={() => setRemoving(true)}>{row}</SwipeToDelete> : row}
      {removing && <Remove id={t.id} />}
      {editing && <EditSheet entry={t} onClose={() => setEditing(false)} />}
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
