import { useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { useAccount } from '../account/AccountContext';
import { hasAccounts } from '../account/config';
import { useColors } from '../theme';
import { Card, Divider, Row, SectionTitle } from '../ui';
import { exportCsv } from './export';
import type { FinanceData } from './model';

export function ExportCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const { exportSheet, sheet } = useAccount();
  const [message, setMessage] = useState<string | null>(null);

  const run = async () => {
    setMessage(null);
    try {
      if (await exportCsv(data)) setMessage('Đã xuất file.');
    } catch {
      setMessage('Chưa xuất được file. Hãy thử lại.');
    }
  };

  const note = message ?? sheet;
  return (
    <View>
      <SectionTitle title="Xuất ra" />
      <Card>
        <Row label="File CSV" icon="file-export" color="#1E7A3C" value="Mở bằng Excel" onPress={run} />
        {hasAccounts() && Platform.OS !== 'android' && (
          <>
            <Divider />
            <Row
              label="Google Trang tính" icon="google-spreadsheet" color="#1E7A3C" value="Lưu vào Drive"
              onPress={() => {
                setMessage(null); // còn câu cũ thì che mất kết quả lần này
                exportSheet().catch(() => setMessage('Không mở được Google. Hãy thử lại.'));
              }}
            />
          </>
        )}
        {note && (
          <>
            <Divider />
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.text, paddingVertical: 12 }}>{note}</Text>
          </>
        )}
      </Card>
    </View>
  );
}
