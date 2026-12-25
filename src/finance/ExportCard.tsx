import { useState } from 'react';
import { Text, View } from 'react-native';

import { useColors } from '../theme';
import { Button, Card, SectionTitle } from '../ui';
import { exportCsv } from './export';
import type { FinanceData } from './model';

export function ExportCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [message, setMessage] = useState<string | null>(null);

  const run = async () => {
    setMessage(null);
    try {
      if (await exportCsv(data)) setMessage('Đã xuất file.');
    } catch {
      setMessage('Chưa xuất được file. Hãy thử lại.');
    }
  };

  return (
    <View>
      <SectionTitle title="Xuất file" />
      <Card>
        <View style={{ paddingVertical: 12, gap: 12 }}>
          <Text style={{ fontSize: 15, color: c.muted }}>
            Tạo file CSV gồm mọi khoản đã ghi, mở bằng Excel hoặc Google Sheets.
          </Text>
          <Button soft icon="file-export" label="Xuất file CSV" onPress={run} />
          {message && (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: 15, color: c.text }}>
              {message}
            </Text>
          )}
        </View>
      </Card>
    </View>
  );
}
