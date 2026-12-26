import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useColors } from '../theme';
import { Card, Divider, Segmented } from '../ui';
import { parseDecimal } from './currency';
import { loan, savingInterest } from './interest';
import { formatVnd } from './model';
import { MoneyInput } from './MoneyInput';

const KINDS = [
  { value: 'saving', label: 'Gửi tiết kiệm' },
  { value: 'loan', label: 'Vay trả góp' },
] as const;
const MAX_MONTHS = 600;

/** Tính thử tiền lãi, không ghi gì vào sổ. */
export function InterestCard() {
  const c = useColors();
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('saving');
  const [amount, setAmount] = useState(0);
  const [extra, setExtra] = useState(0);
  const [rateText, setRate] = useState('');
  const [months, setMonths] = useState('12');
  const rate = parseDecimal(rateText);
  const n = Number(months);
  const ready = (amount > 0 || (kind === 'saving' && extra > 0)) && rateText !== '' && rate >= 0 && rate <= 100 && n >= 1 && n <= MAX_MONTHS;
  const input = [styles.input, { color: c.text, backgroundColor: c.field }];
  const field = (label: string, unit: string, box: ReactNode) => (
    <View style={styles.row}>
      <Text style={[styles.flex, styles.text, { color: c.text }]}>{label}</Text>
      {box}
      <Text style={[styles.unit, { color: c.muted }]}>{unit}</Text>
    </View>
  );
  const result = (label: string, value: number) => (
    <View style={styles.row}>
      <Text style={[styles.flex, styles.text, { color: c.text }]}>{label}</Text>
      <Text style={[styles.amount, { color: c.text }]}>{formatVnd(value)}</Text>
    </View>
  );
  const results = () => {
    if (kind === 'saving') {
      const interest = savingInterest(amount, rate, n, extra);
      const sent = amount + extra * n;
      return (
        <>
          {result('Tổng đã gửi', sent)}<Divider />{result('Tiền lãi', interest)}<Divider />
          {result('Nhận về cả gốc và lãi', sent + interest)}
        </>
      );
    }
    const { monthly, interest } = loan(amount, rate, n);
    return (
      <>
        {result('Trả mỗi tháng', monthly)}<Divider />{result('Tổng tiền lãi', interest)}<Divider />
        {result('Tổng phải trả', amount + interest)}
      </>
    );
  };

  return (
    <View style={styles.list}>
      <Segmented options={KINDS} value={kind} onChange={setKind} />
      <Card>
        {field(kind === 'saving' ? 'Tiền gửi' : 'Tiền vay', 'đ',
          <MoneyInput label="Số tiền" style={[input, styles.wide]} value={amount} onChange={setAmount} />)}
        {kind === 'saving' && (
          <>
            <Divider />
            {field('Gửi thêm mỗi tháng', 'đ',
              <MoneyInput label="Gửi thêm mỗi tháng" style={[input, styles.wide]} value={extra} onChange={setExtra} />)}
          </>
        )}
        <Divider />
        {field('Lãi suất', '%/năm',
          <TextInput
            style={input} accessibilityLabel="Lãi suất mỗi năm" keyboardType="decimal-pad" placeholder="0"
            placeholderTextColor={c.muted} value={rateText} onChangeText={setRate} maxLength={6}
          />)}
        <Divider />
        {field('Thời gian', 'tháng',
          <TextInput
            style={input} accessibilityLabel="Số tháng" keyboardType="number-pad" placeholder="0"
            placeholderTextColor={c.muted} value={months} onChangeText={(t) => setMonths(t.replace(/\D/g, ''))} maxLength={3}
          />)}
      </Card>
      {ready && <Card>{results()}</Card>}
      <Text style={[styles.note, { color: c.muted }]}>
        {kind === 'saving'
          ? 'Lãi trả cuối kỳ, có thể lệch chút ít so với ngân hàng. Tiền gửi thêm tính từ đầu mỗi tháng, kể cả tháng đầu.'
          : 'Trả đều mỗi tháng, lãi theo dư nợ. Chưa gồm phí và bảo hiểm.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 60 },
  flex: { flex: 1, minWidth: 0 },
  text: { fontSize: 16 },
  input: { width: 80, minHeight: 44, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, textAlign: 'right' },
  wide: { width: 140 },
  unit: { fontSize: 14, width: 48 },
  amount: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  note: { fontSize: 14, paddingHorizontal: 4 },
});
