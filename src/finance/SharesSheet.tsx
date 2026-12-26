import { useState } from 'react';
import { Share as Sharing, StyleSheet, Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card, Divider, ErrorText, IconButton, SectionTitle, Sheet, TextButton } from '../ui';
import { useFinance } from './FinanceContext';
import { formatVnd, newId, type Event, type Share } from './model';
import { MoneyInput } from './MoneyInput';
import { saveShares, settleShares, sharesText } from './trip';

/** Chia tiền sau chuyến đi: nhập mỗi người đã trả bao nhiêu, app tính ai đưa ai. `spent` là số đã ghi trong app. */
export function SharesSheet({ event, spent, onClose }: { event: Event; spent: number; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [error, setError] = useState<string | null>(null);
  // Lần đầu thì có sẵn đủ số người; khoản đã ghi trong app là do mình trả.
  const [shares, setShares] = useState<Share[]>(
    () =>
      event.shares ??
      Array.from({ length: Math.max(2, event.people ?? 1) }, (_, i) => ({
        id: newId(), name: i === 0 ? 'Tôi' : `Bạn ${i}`, paid: i === 0 ? Math.max(0, spent) : 0,
      })),
  );
  const total = shares.reduce((sum, x) => sum + x.paid, 0);
  const moves = settleShares(shares);
  const edit = (id: string, change: Partial<Share>) => {
    setShares(shares.map((x) => (x.id === id ? { ...x, ...change } : x)));
    setError(null);
  };
  const save = () => {
    try {
      update((d) => saveShares(d, event.id, shares));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Sheet title="Chia tiền" closeLabel="Huỷ" onClose={onClose} onSave={save}>
      <ErrorText>{error}</ErrorText>
      <SectionTitle title="Mỗi người đã trả" />
      <Card>
        {shares.map((x, i) => (
          <View key={x.id}>
            {i > 0 && <Divider />}
            <View style={styles.row}>
              <TextInput
                style={[styles.name, { color: c.text }]}
                accessibilityLabel={`Tên người ${i + 1}`}
                placeholder="Tên"
                placeholderTextColor={c.muted}
                value={x.name}
                onChangeText={(name) => edit(x.id, { name })}
                maxLength={20}
              />
              <MoneyInput
                label={`Người ${i + 1} đã trả`}
                style={[styles.money, { color: c.text }]}
                value={x.paid}
                onChange={(paid) => edit(x.id, { paid })}
              />
              <Text style={{ fontSize: 16, color: c.text }}>đ</Text>
              <IconButton
                icon="close"
                label={`Bỏ người ${i + 1}`}
                disabled={shares.length <= 2}
                onPress={() => setShares(shares.filter((y) => y.id !== x.id))}
              />
            </View>
          </View>
        ))}
      </Card>
      <Button soft icon="plus" label="Thêm người" onPress={() => setShares([...shares, { id: newId(), name: '', paid: 0 }])} />
      {total > 0 && (
        <>
          <SectionTitle title="Kết quả" />
          <Card>
            <View style={styles.total}>
              <Text style={{ fontSize: 14, color: c.muted }}>Tổng {formatVnd(total)}, mỗi người</Text>
              <Text style={{ fontSize: 26, fontWeight: '700', color: c.text }}>{formatVnd(Math.round(total / shares.length))}</Text>
            </View>
            {moves.map((m, i) => (
              <View key={i}>
                <Divider />
                <View style={styles.row}>
                  <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>{m.from} đưa {m.to}</Text>
                  <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{formatVnd(m.amount)}</Text>
                </View>
              </View>
            ))}
            {moves.length === 0 && <Text style={[styles.even, { color: c.muted }]}>Không ai phải đưa thêm.</Text>}
          </Card>
          <View style={{ alignItems: 'center' }}>
            <TextButton
              label="Gửi cho cả nhóm"
              onPress={() => Sharing.share({ message: sharesText(event.name, shares) }).catch(() => setError('Máy này chưa gửi được.'))}
            />
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 52 },
  name: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, fontWeight: '600' },
  money: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, fontWeight: '600', textAlign: 'right' },
  total: { paddingVertical: 14, gap: 4 },
  even: { fontSize: 14, paddingBottom: 14 },
});
