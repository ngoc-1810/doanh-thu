import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { periodOf } from '../summary/period';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Card, Divider, Icon, OptionRow, Segmented, Sheet, TextButton, type IconName } from '../ui';
import { lookOf } from './category-look';
import { EntryRow } from './EntryRow';
import { walletIcon } from './EntrySheet';
import { useFinance } from './FinanceContext';
import {
  allWallets, editEntries, entriesOf, formatVnd, inTree, deleteEntries, restoreEntries, searchEntries, walletsOf, type Category, type Entry, type FinanceData,
} from './model';

const LIMIT = 100;
const TIMES = [
  { value: 'all', label: 'Mọi ngày' },
  { value: 'this', label: 'Tháng này' },
  { value: 'last', label: 'Tháng trước' },
  { value: 'custom', label: 'Tự chọn' },
] as const;

type Option = { id: string; name: string; icon: IconName; color: string };

/** `picking`: mở ra là chọn nhiều khoản luôn, chưa lọc thì hiện mọi khoản. */
export function SearchSheet({ data, picking, onClose }: { data: FinanceData; picking?: boolean; onClose: () => void }) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [wallet, setWallet] = useState<string>();
  const [categoryId, setCategoryId] = useState<string>();
  const [time, setTime] = useState<(typeof TIMES)[number]['value']>('all');
  const [custom, setCustom] = useState(() => periodOf('month', new Date(), 0, data));
  const [open, setOpen] = useState<string | null>(null);
  const { update } = useFinance();
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(picking ? new Set() : null); // null: không ở chế độ chọn nhiều
  const [confirming, setConfirming] = useState(false);
  const [undo, setUndo] = useState<{ text: string; before: Entry[] } | null>(null);

  const range: { from?: string; to?: string } =
    time === 'all' ? {} : time === 'custom' ? custom : periodOf('month', new Date(), time === 'last' ? -1 : 0, data);
  const filter = { wallet, categoryId, from: range.from, to: range.to };
  const filtering = query.trim() !== '' || Object.values(filter).some(Boolean);
  const showing = filtering || !!picking;
  const found = picking && !filtering ? entriesOf(data) : searchEntries(data, query, filter);
  const sum = (kind: 'income' | 'expense') =>
    found.reduce((total, t) => ('kind' in t && t.kind === kind ? total + t.amount : total), 0);
  // Chỉ tính khoản đang tìm thấy, nên đổi bộ lọc thì không sửa nhầm khoản đã khuất.
  const chosen = picked ? found.filter((t) => picked.has(t.id)) : [];
  const pick = (ids: Iterable<string>) => {
    setPicked(new Set(ids));
    setConfirming(false);
  };
  const toggle = (id: string) => {
    setPicked((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
    setConfirming(false);
  };
  const apply = (verb: string, change: (d: FinanceData, ids: ReadonlySet<string>) => FinanceData) => {
    const ids = new Set(chosen.map((t) => t.id));
    const after = change(data, ids);
    const still = new Set<Entry>([...after.transactions, ...after.transfers, ...(after.debts ?? [])]);
    const before = chosen.filter((t) => !still.has(t));
    const kept = chosen.length - before.length;
    update((d) => change(d, ids));
    setUndo({ text: `${verb} ${before.length} khoản.${kept ? ` ${kept} khoản giữ nguyên.` : ''}`, before });
    pick([]);
  };
  const kinds = new Set(chosen.map((t) => ('kind' in t ? t.kind : undefined)));
  const toOption = (x: Category): Option => ({ id: x.id, name: x.name, ...lookOf(x) });
  const message = !showing
    ? 'Tìm theo tên, ví, ghi chú, ngày hoặc số tiền.'
    : found.length === 0
      ? 'Không tìm thấy khoản nào.'
      : `Tìm thấy ${found.length} khoản, chi ${formatVnd(sum('expense'))}, thu ${formatVnd(sum('income'))}.${
          found.length > LIMIT ? ` Đang hiện ${LIMIT} khoản mới nhất.` : ''
        }`;

  const picker = (label: string, options: Option[], value: string | undefined, pick: (id?: string) => void, all: string | null = 'Tất cả') => (
    <>
      <Press
        accessibilityRole="button"
        accessibilityState={{ expanded: open === label }}
        onPress={() => setOpen(open === label ? null : label)}
        style={styles.row}
      >
        <Text style={[styles.text, { color: c.text }]}>{label}</Text>
        <Text style={{ fontSize: 16, fontWeight: '600', color: value ? c.text : c.muted }}>
          {options.find((o) => o.id === value)?.name ?? all ?? 'Chọn'}
        </Text>
        <Icon name={open === label ? 'chevron-up' : 'chevron-down'} color={c.muted} />
      </Press>
      {open === label && (
        <View accessibilityRole="radiogroup" style={{ paddingLeft: 20 }}>
          {[...(all ? [{ id: undefined, name: all, icon: 'shape' as const, color: c.accent }] : []), ...options].map((o) => (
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
    <Sheet
      title={picking ? 'Chọn khoản' : 'Tìm và lọc'}
      onClose={onClose}
      footer={chosen.length > 0 && (
        <View style={[styles.actions, { alignItems: 'center' }]}>
          {confirming
            ? <TextButton label="Không xoá" onPress={() => setConfirming(false)} />
            : <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, fontWeight: '600', color: c.text }}>Đã chọn {chosen.length} khoản</Text>}
          <TextButton
            danger
            label={confirming ? `Đồng ý xoá ${chosen.length} khoản` : `Xoá ${chosen.length} khoản`}
            onPress={() => (confirming ? apply('Đã xoá', deleteEntries) : setConfirming(true))}
          />
        </View>
      )}
    >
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
          inTree(data.categories.filter((x) => !x.deleted)).map(toOption),
          categoryId,
          setCategoryId,
        )}
      </Card>
      <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.muted }}>
        {message}
      </Text>
      {undo && chosen.length === 0 && (
        <View style={styles.row}>
          <Text accessibilityLiveRegion="polite" style={[styles.text, { color: c.text }]}>{undo.text}</Text>
          {undo.before.length > 0 && (
            <TextButton
              label="Hoàn tác"
              onPress={() => {
                update((d) => restoreEntries(d, undo.before));
                setUndo(null);
              }}
            />
          )}
        </View>
      )}
      {showing && found.length > 0 && (
        <View style={styles.actions}>
          {picked ? (
            <>
              <TextButton
                label={chosen.length === found.length ? 'Bỏ chọn hết' : `Chọn cả ${found.length} khoản`}
                onPress={() => pick(chosen.length === found.length ? [] : found.map((t) => t.id))}
              />
              <TextButton label="Thôi chọn" onPress={() => setPicked(null)} />
            </>
          ) : (
            <TextButton label="Chọn nhiều khoản" onPress={() => pick([])} />
          )}
        </View>
      )}
      {chosen.length > 0 && (
        <Card>
          {(kinds.has('income') || kinds.has('expense')) && (
            <>
              {picker(
                'Đổi sang mục',
                inTree(data.categories.filter((x) => !x.deleted && kinds.has(x.income ? 'income' : 'expense'))).map(toOption),
                undefined,
                (id) => apply('Đã đổi mục', (d, ids) => editEntries(d, ids, { categoryId: id! })),
                null,
              )}
              <Divider />
            </>
          )}
          {picker(
            'Đổi sang ví',
            walletsOf(data).map((w) => ({ id: w.id, name: w.name, icon: walletIcon(w.id), color: '#1B6CB0' })),
            undefined,
            (id) => apply('Đã đổi ví', (d, ids) => editEntries(d, ids, { wallet: id! })),
            null,
          )}
        </Card>
      )}
      {found.length > 0 && (
        <Card>
          {found.slice(0, LIMIT).map((t, i) => (
            <View key={t.id}>
              {i > 0 && <Divider />}
              <EntryRow entry={t} data={data} selected={picked?.has(t.id)} onSelect={toggle} />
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
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
});
