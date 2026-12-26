import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { periodOf } from '../summary/period';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Card, Divider, Icon, OptionRow, Segmented, Sheet, type IconName } from '../ui';
import { lookOf } from './category-look';
import { EntryRow } from './EntryRow';
import { walletIcon } from './EntrySheet';
import { allWallets, formatVnd, searchEntries, type FinanceData } from './model';

const LIMIT = 100;
const TIMES = [
  { value: 'all', label: 'Mọi ngày' },
  { value: 'this', label: 'Tháng này' },
  { value: 'last', label: 'Tháng trước' },
  { value: 'custom', label: 'Tự chọn' },
] as const;

type Option = { id: string; name: string; icon: IconName; color: string };

export function SearchSheet({ data, onClose }: { data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [wallet, setWallet] = useState<string>();
  const [categoryId, setCategoryId] = useState<string>();
  const [time, setTime] = useState<(typeof TIMES)[number]['value']>('all');
  const [custom, setCustom] = useState(() => periodOf('month', new Date(), 0, data));
  const [open, setOpen] = useState<string | null>(null);

  const range: { from?: string; to?: string } =
    time === 'all' ? {} : time === 'custom' ? custom : periodOf('month', new Date(), time === 'last' ? -1 : 0, data);
  const filter = { wallet, categoryId, from: range.from, to: range.to };
  const filtering = query.trim() !== '' || Object.values(filter).some(Boolean);
  const found = searchEntries(data, query, filter);
  const sum = (kind: 'income' | 'expense') =>
    found.reduce((total, t) => ('kind' in t && t.kind === kind ? total + t.amount : total), 0);
  const message = !filtering
    ? 'Gõ tên khoản, ví, ghi chú, ngày hoặc số tiền, hoặc chọn bộ lọc.'
    : found.length === 0
      ? 'Không tìm thấy khoản nào.'
      : `Tìm thấy ${found.length} khoản, chi ${formatVnd(sum('expense'))}, thu ${formatVnd(sum('income'))}.${
          found.length > LIMIT ? ` Đang hiện ${LIMIT} khoản mới nhất.` : ''
        }`;

  const picker = (label: string, options: Option[], value: string | undefined, pick: (id?: string) => void) => (
    <>
      <Press
        accessibilityRole="button"
        accessibilityState={{ expanded: open === label }}
        onPress={() => setOpen(open === label ? null : label)}
        style={styles.row}
      >
        <Text style={[styles.text, { color: c.text }]}>{label}</Text>
        <Text style={{ fontSize: 16, fontWeight: '600', color: value ? c.text : c.muted }}>
          {options.find((o) => o.id === value)?.name ?? 'Tất cả'}
        </Text>
        <Icon name={open === label ? 'chevron-up' : 'chevron-down'} color={c.muted} />
      </Press>
      {open === label && (
        <View accessibilityRole="radiogroup" style={{ paddingLeft: 20 }}>
          {[{ id: undefined, name: 'Tất cả', icon: 'shape' as const, color: c.accent }, ...options].map((o) => (
            <OptionRow
              key={o.id ?? 'all'}
              label={o.name}
              icon={o.icon}
              color={o.color}
              selected={o.id === value}
              onPress={() => {
                pick(o.id);
                setOpen(null);
              }}
            />
          ))}
        </View>
      )}
    </>
  );
  const dateRow = (label: string, side: 'from' | 'to') => (
    <View style={styles.row}>
      <Text style={[styles.text, { color: c.text }]}>{label}</Text>
      <DateField
        mode="date"
        day={custom[side]}
        time="00:00"
        onDay={(day) => setCustom({ ...custom, [side]: day })}
        onTime={() => {}}
        max={new Date(`${periodOf('year', new Date()).to}T00:00:00`)}
      />
    </View>
  );

  return (
    <Sheet title="Tìm và lọc" closeLabel="Đóng" onClose={onClose}>
      <TextInput
        style={{
          minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16,
          backgroundColor: c.card, color: c.text,
        }}
        accessibilityLabel="Tìm khoản đã ghi"
        placeholder="Ví dụ: sữa, 50.000, 25/12"
        placeholderTextColor={c.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      <Segmented options={TIMES} value={time} onChange={setTime} />
      <Card>
        {time === 'custom' && (
          <>
            {dateRow('Từ ngày', 'from')}
            <Divider />
            {dateRow('Đến ngày', 'to')}
            <Divider />
          </>
        )}
        {picker(
          'Ví',
          allWallets(data).map((w) => ({ id: w.id, name: w.name, icon: walletIcon(w.id), color: '#1B6CB0' })),
          wallet,
          setWallet,
        )}
        <Divider />
        {picker(
          'Mục',
          data.categories.filter((x) => !x.deleted).map((x) => ({ id: x.id, name: x.name, ...lookOf(x) })),
          categoryId,
          setCategoryId,
        )}
      </Card>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.muted }}>
        {message}
      </Text>
      {found.length > 0 && (
        <Card>
          {found.slice(0, LIMIT).map((t, i) => (
            <View key={t.id}>
              {i > 0 && <Divider />}
              <EntryRow entry={t} data={data} />
            </View>
          ))}
        </Card>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 },
  text: { flex: 1, fontSize: 16 },
});
