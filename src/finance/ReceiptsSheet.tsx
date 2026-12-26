import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { tap } from '../motion';
import { DateField } from '../schedule/date-field';
import { useColors } from '../theme';
import { Button, Card, Divider, ErrorText, OptionRow, Row, Sheet } from '../ui';
import { lookOf } from './category-look';
import { useFinance } from './FinanceContext';
import { addTransaction, inTree, toDateString, type FinanceData, type WalletId } from './model';
import { MoneyInput } from './MoneyInput';
import { Photo } from './PhotoRow';
import type { Added } from './photo';
import { isReceipt, readQuick } from './quick';

type Draft = { id: string; amount: number; note: string; date: string; categoryId: string | null };

/** Nhiều hoá đơn chọn cùng lúc: mỗi ảnh một khoản chi, xem lại rồi lưu một lượt. */
export function ReceiptsSheet({ data, receipts, wallet, eventId, onSaved, onClose }: {
  data: FinanceData; receipts: Added[]; wallet: WalletId; eventId?: string; onSaved: () => void; onClose: () => void;
}) {
  const c = useColors();
  const { update } = useFinance();
  const [today] = useState(() => new Date());
  const categories = inTree(data.categories).filter((x) => !x.income && !x.deleted);
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    receipts.map(({ id, text }) => {
      const read = isReceipt(text) ? readQuick(data, text, toDateString(today)) : null;
      return {
        id, amount: read?.amount ?? 0, note: (read?.note ?? '').slice(0, 100), date: read?.date ?? toDateString(today), categoryId: read?.categoryId ?? null,
      };
    }));
  const [open, setOpen] = useState<string | null>(null); // hoá đơn đang chọn mục
  const [error, setError] = useState<string | null>(null);
  const change = (id: string, next: Partial<Draft>) => {
    setDrafts(drafts.map((d) => (d.id === id ? { ...d, ...next } : d)));
    setError(null);
  };

  const save = () => {
    try {
      update((d) =>
        drafts.reduce((next, { id, ...draft }, i) => {
          try {
            return addTransaction(next, { ...draft, kind: 'expense', wallet, eventId, photo: id });
          } catch (e) {
            throw new Error(`Hoá đơn ${i + 1}: ${(e as Error).message}`);
          }
        }, d));
      tap();
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Sheet title={`${drafts.length} hoá đơn`} closeLabel="Quay lại" onClose={onClose}>
      {drafts.map((draft, i) => {
        const category = categories.find((x) => x.id === draft.categoryId);
        return (
          <Card key={draft.id}>
            <Text style={[styles.title, { color: c.muted }]}>Hoá đơn {i + 1}</Text>
            <Photo
              id={draft.id} removeLabel="Bỏ hoá đơn này"
              onRemove={() => (drafts.length > 1 ? setDrafts(drafts.filter((d) => d.id !== draft.id)) : onClose())}
            />
            <Divider />
            <View style={styles.row}>
              <Text style={[styles.flex, styles.text, { color: c.text }]}>Số tiền</Text>
              <MoneyInput
                label={`Số tiền hoá đơn ${i + 1}`} style={[styles.money, { color: c.danger }]} value={draft.amount}
                onChange={(amount) => change(draft.id, { amount })}
              />
              <Text style={[styles.text, { color: c.danger }]}>đ</Text>
            </View>
            <Divider />
            <Row
              label={category?.name ?? 'Chọn khoản nhỏ'} {...lookOf(category)} expanded={open === draft.id}
              onPress={() => setOpen(open === draft.id ? null : draft.id)}
            />
            {open === draft.id && (
              <View accessibilityRole="radiogroup" style={styles.options}>
                {categories.map((x) => (
                  <OptionRow
                    key={x.id} label={x.name} {...lookOf(x)} selected={x.id === draft.categoryId}
                    onPress={() => {
                      change(draft.id, { categoryId: x.id });
                      setOpen(null);
                    }}
                  />
                ))}
              </View>
            )}
            <Divider />
            <View style={styles.row}>
              <Text style={[styles.flex, styles.text, { color: c.text }]}>Ngày</Text>
              <DateField mode="date" day={draft.date} time="00:00" onDay={(date) => change(draft.id, { date })} onTime={() => {}} max={today} />
            </View>
            <Divider />
            <TextInput
              style={[styles.text, styles.note, { color: c.text }]}
              accessibilityLabel={`Ghi chú hoá đơn ${i + 1}`} placeholder="Ghi chú (không bắt buộc)" placeholderTextColor={c.muted}
              value={draft.note} onChangeText={(note) => change(draft.id, { note })} maxLength={100}
            />
          </Card>
        );
      })}
      <ErrorText>{error}</ErrorText>
      <Button icon="check" label={`Lưu ${drafts.length} khoản`} onPress={save} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  text: { fontSize: 16 },
  title: { fontSize: 14, paddingTop: 12, paddingBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  money: { fontSize: 18, fontWeight: '700', minHeight: 44, width: 150, textAlign: 'right' },
  note: { minHeight: 56 },
  options: { paddingLeft: 20, paddingBottom: 4 },
});
