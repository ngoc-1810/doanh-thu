import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CheckList } from '../CheckList';
import { useColors } from '../theme';
import { Button } from '../ui';
import { EntrySheet } from './EntrySheet';
import { useFinance } from './FinanceContext';
import { formatVnd, newId, throwAway, toDateString, type FinanceData, type ShopItem } from './model';
import { addItem, priceOf, toEntry } from './shopping';

/** Món cần mua. Tích các món đã mua rồi ghi chung thành một khoản chi, ghi xong thì món rời danh sách. */
export function ShoppingCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [text, setText] = useState('');
  const [buying, setBuying] = useState<ShopItem[] | null>(null);
  const today = toDateString(new Date());
  const items = data.shopping ?? [];
  const bought = items.filter((x) => x.done);
  const change = (next: (list: ShopItem[]) => ShopItem[]) => update((d) => ({ ...d, shopping: next(d.shopping ?? []) }));
  const add = () => {
    if (!text.trim()) return;
    update((d) => addItem(d, text, newId(), today));
    setText('');
  };

  return (
    <View style={styles.list}>
      <CheckList
        label="Món cần mua"
        placeholder="Ví dụ: sữa 35k"
        text={text}
        onText={setText}
        onAdd={add}
        items={items.map((x) => ({ name: x.price ? `${x.name} · ${formatVnd(x.price)}` : x.name, done: !!x.done }))}
        onToggle={(i) => change((list) => list.map((x) => (x.id === items[i].id ? { ...x, done: !x.done } : x)))}
        onRemove={(i) =>
          update((d) => throwAway({ ...d, shopping: d.shopping?.filter((x) => x.id !== items[i].id) }, { type: 'shop', item: items[i] }))
        }
      />
      {priceOf(items) > 0 && (
        <Text style={[styles.total, { color: c.muted }]}>Dự tính tất cả: {formatVnd(priceOf(items))}</Text>
      )}
      {bought.length > 0 && (
        <Button icon="cart-check" label={`Ghi khoản chi cho ${bought.length} món`} onPress={() => setBuying(bought)} />
      )}
      {buying && (
        <EntrySheet
          data={data}
          prefill={toEntry(data, buying, today)}
          onSaved={() => change((list) => list.filter((x) => !buying.some((b) => b.id === x.id)))}
          onClose={() => setBuying(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  total: { fontSize: 14, paddingHorizontal: 4 },
});
