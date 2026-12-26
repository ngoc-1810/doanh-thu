import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { applyTasks } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { useColors } from '../theme';
import { Badge, Card, Divider, Empty, ErrorText, Icon, TextButton, type IconName } from '../ui';
import { useFinance } from './FinanceContext';
import { describeEntry, formatDate, formatVnd, restoreEntries, toDateString, type FinanceData, type Removed } from './model';
import { binOf, daysLeft, KEEP_DAYS, restoreRemoved, tasksOf } from './trash';

const LOOK: Record<Removed['type'], { name: string; icon: IconName; color: string }> = {
  task: { name: 'Việc trong lịch', icon: 'calendar-check', color: '#1B6CB0' },
  kind: { name: 'Nhóm việc', icon: 'tag', color: '#1B6CB0' },
  book: { name: 'Sổ thu chi', icon: 'notebook', color: '#1E7A3C' },
  event: { name: 'Chuyến đi', icon: 'bag-suitcase', color: '#B0306A' },
  plan: { name: 'Chỗ trong chuyến đi', icon: 'map-marker', color: '#B0306A' },
  pack: { name: 'Đồ cần mang', icon: 'bag-checked', color: '#1E7A3C' },
  recurring: { name: 'Khoản lặp lại', icon: 'calendar-sync', color: '#1E7A3C' },
  shop: { name: 'Cần mua', icon: 'cart', color: '#1B6CB0' },
  category: { name: 'Mục thu chi', icon: 'shape', color: '#A8432F' },
  wallet: { name: 'Ví, tài khoản', icon: 'wallet', color: '#A65A00' },
};
const PAGE = 50;

type Line = { id: string; at: string; title: string; note: string; icon: IconName; color: string; restore: () => Promise<void> };

/** Mọi thứ đã xoá trong 30 ngày, mới nhất trước, lấy lại được từng thứ. */
export function TrashCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const today = toDateString(new Date());

  const bring = async (r: Removed) => {
    restoreRemoved(data, r, today); // không về được thì báo lỗi trước khi đụng tới Lịch
    const tasks = tasksOf(data, r, new Date());
    await applyTasks([], tasks);
    update((d) => restoreRemoved(d, r, today));
    if (tasks.length > 0) syncReminders().catch(console.error); // tab Lịch sẽ báo nếu chưa đặt được lời nhắc
  };
  const lines: Line[] = [
    ...(data.trash ?? []).map((t) => {
      const { title, wallet } = describeEntry(data, t);
      return {
        id: t.id, at: t.deletedAt ?? today, title: `${title} · ${formatVnd(t.amount)}`, note: [formatDate(t.date), wallet, t.note].filter(Boolean).join(' · '),
        icon: 'cash' as const, color: '#A65A00', restore: async () => update((d) => restoreEntries(d, [t])),
      };
    }),
    ...binOf(data).map((r) => ({ id: r.id, at: r.at, title: titleOf(data, r), note: LOOK[r.type].name, icon: LOOK[r.type].icon, color: LOOK[r.type].color, restore: () => bring(r) })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

  const clear = () => {
    const gone = new Set(binOf(data).map((r) => r.id));
    update((d) => ({ ...d, trash: [], bin: d.bin?.filter((r) => !gone.has(r.id)) }));
  };

  if (lines.length === 0) {
    return (
      <Empty icon="delete-empty" color="#4F6470">Thùng rác trống. Đồ đã xoá nằm ở đây {KEEP_DAYS} ngày.</Empty>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.hint}>
        <Icon name="timer-sand" color={c.muted} size={20} />
        <Text style={{ fontSize: 14, color: c.muted }}>Tự xoá hẳn sau {KEEP_DAYS} ngày</Text>
      </View>
      <ErrorText>{error}</ErrorText>
      <Card>
        {lines.slice(0, shown).map((x, i) => (
          <View key={x.id}>
            {i > 0 && <Divider />}
            <View style={styles.row}>
              <Badge icon={x.icon} color={x.color} size={36} />
              <View style={styles.flex}>
                <Text numberOfLines={2} style={[styles.text, { color: c.text }]}>{x.title}</Text>
                <Text numberOfLines={2} style={{ fontSize: 14, color: c.muted }}>{x.note}</Text>
                <Text style={{ fontSize: 12, color: c.muted }}>Còn {daysLeft(x.at, today)} ngày</Text>
              </View>
              <TextButton label="Lấy lại" onPress={() => x.restore().then(() => setError(null), (e) => setError((e as Error).message))} />
            </View>
          </View>
        ))}
      </Card>
      <View style={styles.actions}>
        {lines.length > shown && <TextButton label={`Xem thêm ${lines.length - shown}`} onPress={() => setShown(shown + PAGE)} />}
        {confirming && <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />}
        <TextButton
          danger
          label={confirming ? `Xoá hẳn ${lines.length} mục` : 'Dọn sạch'}
          onPress={() => {
            if (confirming) clear();
            setConfirming(!confirming);
          }}
        />
      </View>
    </View>
  );
}

const titleOf = (data: FinanceData, r: Removed) => {
  if (r.type === 'task') return r.item.title;
  if (r.type !== 'recurring') return r.item.name;
  const name = r.item.note || data.categories.find((x) => x.id === r.item.categoryId)?.name || 'Khoản lặp lại';
  return `${name} · ${formatVnd(r.item.amount)}`;
};

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8 },
  text: { fontSize: 16, fontWeight: '600' },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 24 },
});
