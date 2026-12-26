import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { periodOf } from '../summary/period';
import { totals } from '../summary/summary';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Badge, Button, Card, Divider, ErrorText, Icon, IconButton, TextButton } from '../ui';
import { KEEP_DAYS } from './trash';
import { addBook, booksOf, current, openBook, removeBook, renameBook } from './books';
import { BookTransfer } from './BookTransfer';
import { useFinance } from './FinanceContext';
import { applyRecurring, entriesOf, shownVnd, toDateString, totalBalance, type Book, type FinanceData } from './model';
import { forgetTasks } from './PlanItemSheet';

/** Các sổ thu chi tách riêng nhau: mỗi sổ có ví, khoản, ngân sách, vay nợ và chuyến đi của nó. Chạm để mở. */
export function BooksCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [editing, setEditing] = useState<string | null>(null); // id sổ, 'new', hoặc 'move' là chuyển tiền sang sổ khác
  const today = toDateString(new Date());
  const active = current(data).id;
  const stop = () => setEditing(null);
  const books = booksOf(data).map((b) => ({ ...b, data: applyRecurring(b.data, today) }));
  const month = periodOf('month', new Date(), 0, data);
  const sum = (of: (d: FinanceData) => number) => shownVnd(data, books.reduce((n, b) => n + of(b.data), 0));
  return (
    <View style={styles.list}>
      {editing === 'new' && (
        <Card>
          <BookEditor onSave={(name) => update((d) => addBook(d, name, today))} onDone={stop} />
        </Card>
      )}
      {editing === 'move' && <BookTransfer data={data} onDone={stop} />}
      {!editing && <Button soft icon="plus" label="Thêm sổ" onPress={() => setEditing('new')} />}
      <Card>
        {books.map((book, i) => {
          const selected = book.id === active;
          const count = entriesOf(book.data).length;
          return (
            <View key={book.id}>
              {i > 0 && <Divider />}
              {editing === book.id ? (
                <BookEditor
                  book={book}
                  onSave={(name) => update((d) => renameBook(d, book.id, name))}
                  onRemove={
                    selected
                      ? undefined
                      : () => {
                          update((d) => removeBook(d, book.id));
                          forgetTasks((book.data.events ?? []).flatMap((e) => e.plan ?? [])).catch(() => {}); // lần mở Lịch sau tự đặt lại lời nhắc
                        }
                  }
                  onDone={stop}
                />
              ) : (
                <View style={styles.row}>
                  <Press
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => !editing && update((d) => openBook(d, book.id, today))}
                    style={[styles.row, styles.flex]}
                  >
                    <Badge icon="notebook" color={selected ? '#1E7A3C' : '#4F6470'} size={36} />
                    <View style={styles.flex}>
                      <Text style={{ fontSize: 16, color: c.text, fontWeight: selected ? '700' : '500' }}>{book.name}</Text>
                      <Text style={{ fontSize: 14, color: c.muted }}>
                        {count} khoản · {shownVnd(data, totalBalance(book.data))}
                      </Text>
                    </View>
                    {selected && <Icon name="check" color={c.accent} />}
                  </Press>
                  <IconButton icon="pencil" label={`Sửa ${book.name}`} onPress={() => !editing && setEditing(book.id)} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
      {books.length > 1 && !editing && (
        <Card>
          {([
            ['Tổng mọi sổ', sum(totalBalance), c.text],
            ['Thu tháng này', sum((d) => totals(d.transactions, month).income), c.income],
            ['Chi tháng này', sum((d) => totals(d.transactions, month).expense), c.danger],
          ] as const).map(([label, value, color], i) => (
            <View key={label}>
              {i > 0 && <Divider />}
              <View style={styles.total}>
                <Text style={{ fontSize: 16, color: c.text }}>{label}</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color }}>{value}</Text>
              </View>
            </View>
          ))}
          <Divider />
          <TextButton label="Chuyển tiền sang sổ khác" onPress={() => setEditing('move')} />
        </Card>
      )}
    </View>
  );
}

function BookEditor(props: { book?: Book; onSave: (name: string) => void; onRemove?: () => void; onDone: () => void }) {
  const c = useColors();
  const { book, onRemove, onDone } = props;
  const [name, setName] = useState(book?.name ?? '');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      props.onSave(name);
      onDone();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  if (confirming) {
    return (
      <View style={styles.editor}>
        <Text style={{ fontSize: 14, color: c.danger }}>
          Xoá sổ "{book!.name}" cùng {entriesOf(book!.data).length} khoản, ví, vay nợ và chuyến đi trong sổ? Lấy lại được trong Thùng rác {KEEP_DAYS} ngày.
        </Text>
        <View style={styles.actions}>
          <TextButton label="Không xoá" onPress={() => setConfirming(false)} />
          <TextButton
            danger
            label="Xoá sổ"
            onPress={() => {
              onRemove!();
              onDone();
            }}
          />
        </View>
      </View>
    );
  }
  return (
    <View style={styles.editor}>
      <TextInput
        style={[styles.input, { color: c.text, backgroundColor: c.background }]}
        accessibilityLabel="Tên sổ"
        placeholder="Tên sổ, ví dụ Cửa hàng"
        placeholderTextColor={c.muted}
        value={name}
        onChangeText={setName}
        onSubmitEditing={save}
        maxLength={30}
        autoFocus
      />
      <ErrorText>{error}</ErrorText>
      <Button label={book ? 'Lưu tên sổ' : 'Tạo và mở sổ'} onPress={save} />
      <View style={styles.actions}>
        <TextButton label="Huỷ" onPress={onDone} />
        {onRemove && <TextButton danger label="Xoá sổ này" onPress={() => setConfirming(true)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 },
  total: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', alignContent: 'center', columnGap: 12, minHeight: 48 },
  editor: { paddingVertical: 12, gap: 12 },
  input: { minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
});
