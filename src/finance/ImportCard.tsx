import { File } from 'expo-file-system';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card, Divider, ErrorText, Row, SectionTitle, TextButton } from '../ui';
import { useFinance } from './FinanceContext';
import { applyImport, readImport, undoImport, type Import } from './import';
import { readXlsx } from './xlsx';
import { formatDate, formatVnd, type FinanceData } from './model';

const MAX_SIZE = 1_000_000; // khoảng 20.000 khoản, bằng mức tài khoản lưu được

/** Nhập khoản từ file CSV hoặc Excel: chọn file, xem trước, rồi mới ghi vào sổ đang mở. */
export function ImportCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { update } = useFinance();
  const [plan, setPlan] = useState<Import | null>(null);
  const [done, setDone] = useState<Import | null>(null); // vừa nhập, còn hoàn tác được
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    setDone(null);
    setPlan(null);
    const { result: file } = await File.pickFileAsync();
    if (!file) return;
    if (file.size > MAX_SIZE) return setError('File quá lớn. Hãy xuất từng năm rồi nhập từng file.');
    let source: string | string[][];
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      // File .xlsx là file nén, luôn mở đầu bằng PK.
      source = bytes[0] === 0x50 && bytes[1] === 0x4b ? readXlsx(bytes) : await file.text();
    } catch {
      return setError('Không mở được file này.');
    }
    try {
      setPlan(readImport(data, source));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <View>
      <SectionTitle title="Nhập vào sổ" />
      <Card>
        <Row label="Chọn file" icon="file-import" color="#1B6CB0" value="CSV, Excel" onPress={pick} />
        {(error || plan || done) && <Divider />}
        {(error || plan || done) && (
          <View style={{ paddingVertical: 12, gap: 12 }}>
            <ErrorText>{error}</ErrorText>
            {plan && (
              <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, color: c.text }}>{describe(plan)}</Text>
            )}
            {done && (
              <Text accessibilityLiveRegion="polite" style={{ fontSize: 16, color: c.text }}>
                Đã nhập {done.transactions.length} khoản. Số dư ví chưa khớp thì sửa bằng Chỉnh số dư.
              </Text>
            )}
            {plan && plan.transactions.length > 0 && (
              <>
                <Button
                  icon="file-import"
                  label={`Nhập ${plan.transactions.length} khoản`}
                  onPress={() => {
                    update((d) => applyImport(d, plan));
                    setDone(plan);
                    setPlan(null);
                  }}
                />
                <View style={{ alignItems: 'center' }}><TextButton label="Không nhập" onPress={() => setPlan(null)} /></View>
              </>
            )}
            {done && (
              <View style={{ alignItems: 'center' }}>
                <TextButton
                  danger
                  label="Hoàn tác lần nhập này"
                  onPress={() => {
                    update((d) => undoImport(d, done));
                    setDone(null);
                  }}
                />
              </View>
            )}
          </View>
        )}
      </Card>
    </View>
  );
}

function describe({ transactions, categories, banks, skipped, duplicates }: Import): string {
  const total = (kind: string) => formatVnd(transactions.reduce((sum, t) => (t.kind === kind ? sum + t.amount : sum), 0));
  const dates = transactions.map((t) => t.date).sort();
  const names = (list: { name: string }[]) => list.slice(0, 5).map((x) => x.name).join(', ') + (list.length > 5 ? '...' : '');
  return [
    transactions.length > 0
      ? `Có ${transactions.length} khoản, từ ${formatDate(dates[0])} đến ${formatDate(dates[dates.length - 1])}.\nChi ${total('expense')}, thu ${total('income')}.`
      : 'Không có khoản mới nào để nhập.',
    categories.length > 0 && `Thêm ${categories.length} mục: ${names(categories)}.`,
    banks.length > 0 && `Thêm ${banks.length} ví: ${names(banks)}.`,
    duplicates > 0 && `Bỏ ${duplicates} khoản đã có trong sổ.`,
    skipped > 0 && `Bỏ ${skipped} dòng chuyển tiền, vay nợ, ngoại tệ hoặc không đọc được.`,
  ].filter(Boolean).join('\n');
}
