import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { requestNotificationPermission } from '../notifications';
import { addDays } from '../schedule/model';
import { useColors } from '../theme';
import { Button, ConfirmButton, Card, Divider, ErrorText, Sheet, TextButton, Toggle } from '../ui';
import { useFinance } from './FinanceContext';
import { CASH, newId, removeWallet, setWallets, toDateString, walletsOf, type Bank, type FinanceData } from './model';
import { MoneyInput } from './MoneyInput';
import { Stepper } from './SettingsCard';

export function WalletsSheet({ data, onClose }: { data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [banks, setBanks] = useState(data.banks);
  const [opening, setOpening] = useState(data.openingBalances);
  const [error, setError] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<{ id: string; message: string } | null>(null);
  const draft = { ...data, banks, openingBalances: opening };
  const shown = walletsOf(draft).filter((w) => w.id !== CASH);

  const save = () => {
    try {
      update((d) => setWallets(d, banks, opening));
      if (banks.some((b) => b.limit && !b.deleted)) requestNotificationPermission().catch(console.error);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // Chỉ xoá thật khi bấm Lưu, giống mọi thay đổi khác ở đây.
  const remove = (id: string) => {
    setRemoveError(null);
    if (!data.banks.some((b) => b.id === id)) {
      const { [id]: _, ...rest } = opening; // ví vừa thêm, chưa lưu
      setOpening(rest);
      return setBanks(banks.filter((b) => b.id !== id));
    }
    try {
      setBanks(removeWallet(draft, id).banks);
    } catch (e) {
      setRemoveError({ id, message: (e as Error).message });
    }
  };

  /** Ví còn tiền thì không xoá được: báo lý do ngay, không hỏi lại rồi mới từ chối. */
  const canRemove = (id: string) => {
    if (!data.banks.some((b) => b.id === id)) return true;
    try {
      removeWallet(draft, id);
      return true;
    } catch {
      return false;
    }
  };

  const setBank = (id: string, change: Partial<Bank>) =>
    setBanks(banks.map((b) => (b.id === id ? { ...b, ...change } : b)));

  const money = (title: string, label: string, value: number, onChange: (value: number) => void) => (
    <View style={styles.row}>
      <Text style={{ fontSize: 16, color: c.muted }}>{title}</Text>
      <MoneyInput label={label} style={[styles.money, { color: c.text }]} value={value} onChange={onChange} />
      <Text style={{ fontSize: 16, color: c.text }}>đ</Text>
    </View>
  );
  const balance = (id: string, label: string) =>
    money('Số dư ban đầu', label, opening[id], (value) => setOpening({ ...opening, [id]: value }));

  return (
    <Sheet title="Ví của tôi" onClose={onClose} onSave={save}>
      <Text style={{ fontSize: 14, color: c.muted }}>
        Số dư ban đầu là số tiền có sẵn trong ví trước khi bạn bắt đầu ghi.
      </Text>
      <ErrorText>{error}</ErrorText>
      <Card>
        <View style={styles.row}>
          <Text style={[styles.name, { color: c.text }]}>Tiền mặt</Text>
        </View>
        <Divider />
        {balance(CASH, 'Tiền mặt ban đầu')}
      </Card>
      {shown.map((b, i) => (
        <Card key={b.id}>
          <TextInput
            style={[styles.name, styles.input, { color: c.text }]}
            accessibilityLabel={`Tên ngân hàng ${i + 1}`}
            placeholder="Tên, ví dụ Vietcombank, Quỹ mua xe"
            placeholderTextColor={c.muted}
            value={b.name}
            onChangeText={(name) => setBank(b.id, { name })}
            maxLength={30}
          />
          <Divider />
          {b.limit === undefined ? balance(b.id, `Số dư ban đầu ngân hàng ${i + 1}`) : (
            <>
              {money('Nợ ban đầu', `Nợ ban đầu ${i + 1}`, Math.abs(opening[b.id]), (owed) => setOpening({ ...opening, [b.id]: 0 - owed }))}
              <Divider />
              {money('Hạn mức', `Hạn mức ${i + 1}`, b.limit, (limit) => setBank(b.id, { limit }))}
              <Divider />
              <Stepper
                icon="calendar-month" label="Ngày trả nợ" unit="ngày" max={31} value={b.payDay ?? 1}
                onChange={(payDay) => setBank(b.id, { payDay })}
              />
              <Divider />
              <View style={styles.row}>
                <Text style={{ flex: 1, fontSize: 16, color: c.muted }}>Có ngày chốt sao kê</Text>
                <Toggle
                  accessibilityLabel={`Có ngày chốt sao kê ${i + 1}`} value={!!b.closeDay}
                  onValueChange={(on) => setBank(b.id, { closeDay: on ? 25 : undefined })}
                />
              </View>
              {!!b.closeDay && (
                <Stepper
                  icon="calendar-lock" label="Ngày chốt" unit="ngày" max={31} value={b.closeDay}
                  onChange={(closeDay) => setBank(b.id, { closeDay })}
                />
              )}
            </>
          )}
          <Divider />
          {b.limit === undefined && money('Mục tiêu tiết kiệm', `Mục tiêu tiết kiệm ${i + 1}`, b.goal ?? 0, (goal) => setBank(b.id, { goal }))}
          {b.limit === undefined && <Divider />}
          {!!b.goal && (
            <>
              <View style={styles.row}>
                <Text style={{ flex: 1, fontSize: 16, color: c.muted }}>Hạn đạt mục tiêu</Text>
                {b.goalDate && (
                  <DateField mode="date" day={b.goalDate} time="00:00" onDay={(goalDate) => setBank(b.id, { goalDate })} onTime={() => {}} />
                )}
                <Toggle
                  accessibilityLabel={`Đặt hạn mục tiêu ${i + 1}`}
                  value={!!b.goalDate}
                  onValueChange={(on) => setBank(b.id, { goalDate: on ? addDays(toDateString(new Date()), 180) : undefined })}
                />
              </View>
              <Divider />
            </>
          )}
          <View style={styles.row}>
            <Text style={{ flex: 1, fontSize: 16, color: c.muted }}>Thẻ tín dụng</Text>
            <Toggle
              accessibilityLabel={`Thẻ tín dụng ${i + 1}`}
              value={b.limit !== undefined}
              onValueChange={(on) => {
                setBank(b.id, on ? { limit: 0, payDay: 15, goal: undefined, goalDate: undefined } : { limit: undefined, payDay: undefined, closeDay: undefined });
                // Số dư của thẻ là số đang nợ, nên đổi dấu theo.
                setOpening({ ...opening, [b.id]: on ? 0 - Math.abs(opening[b.id]) : Math.abs(opening[b.id]) });
              }}
            />
          </View>
          <Divider />
          <View style={styles.row}>
            <Text style={{ flex: 1, fontSize: 16, color: c.muted }}>Không tính vào tổng tiền</Text>
            <Toggle
              accessibilityLabel={`Không tính vào tổng tiền ${i + 1}`}
              value={!!b.excluded}
              onValueChange={(excluded) => setBank(b.id, { excluded })}
            />
          </View>
          <Divider />
          <View style={styles.row}>
            {canRemove(b.id) ? (
              <ConfirmButton
                label="Xoá ví" title={`Xoá "${b.name || 'ví này'}"?`} text="Bấm Lưu ở góc trên thì mới xoá thật. Các khoản đã ghi vẫn giữ nguyên."
                onConfirm={() => remove(b.id)}
              />
            ) : (
              <TextButton danger label="Xoá ví" onPress={() => remove(b.id)} />
            )}
          </View>
          <ErrorText>{removeError?.id === b.id ? removeError.message : null}</ErrorText>
        </Card>
      ))}
      <Button
        soft
        icon="plus"
        label="Thêm ngân hàng, thẻ hoặc quỹ"
        onPress={() => {
          const id = newId();
          setBanks([...banks, { id, name: '' }]);
          setOpening({ ...opening, [id]: 0 });
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 50 },
  name: { fontSize: 16, fontWeight: '600' },
  input: { minHeight: 50 },
  money: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 16, fontWeight: '600', textAlign: 'right' },
});
