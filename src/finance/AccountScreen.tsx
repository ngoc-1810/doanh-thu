import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ACCENTS, useAccent, type Accent } from '../theme';
import { Badge, Card, Divider, ErrorText, Icon, Screen, SectionTitle, TextButton, Title } from '../ui';
import { lookOf } from './category-look';
import { CategoryEditor } from './CategoryEditor';
import { BackupCard } from './BackupCard';
import { DailyReminderCard } from './DailyReminderCard';
import { DebtsCard } from './DebtsCard';
import { EventsCard } from './EventsCard';
import { ExportCard } from './ExportCard';
import { useFinance } from './FinanceContext';
import { GoalsCard } from './GoalsCard';
import { formatVnd } from './model';
import { RecurringCard } from './RecurringCard';
import { WalletsCard } from './WalletsCard';

/** Quản lý ở một chỗ: ví, mục tiêu tiết kiệm, khoản nhỏ kèm ngân sách, khoản lặp lại, chuyến đi, vay nợ, nhắc ghi, sao lưu, xuất file, màu chủ đạo. */
export function AccountScreen() {
  const { accent, setAccent, colors: c } = useAccent();
  const { data, error } = useFinance();
  const [editing, setEditing] = useState<string | null>(null); // id khoản nhỏ, hoặc 'new', 'new-income'
  const stop = () => setEditing(null);
  const categoryList = (income: boolean) => {
    const adding = income ? 'new-income' : 'new';
    return (
      <View>
        <SectionTitle
          title={income ? 'Mục thu' : 'Khoản nhỏ và ngân sách'}
          right={data && !editing && <TextButton label="Thêm khoản" onPress={() => setEditing(adding)} />}
        />
        <View style={styles.list}>
          {editing === adding && <CategoryEditor income={income} onSaved={stop} onCancel={stop} />}
          <Card>
            {data?.categories.filter((x) => !x.deleted && !!x.income === income).map((category, i) => (
              <View key={category.id}>
                {i > 0 && <Divider />}
                {editing === category.id ? (
                  <View style={styles.editor}>
                    <CategoryEditor category={category} onSaved={stop} onCancel={stop} />
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint="Sửa khoản nhỏ"
                    disabled={editing !== null} // Đang sửa dở thì phải Lưu hoặc Huỷ trước, để không mất phần đang nhập.
                    onPress={() => setEditing(category.id)}
                    style={styles.row}
                  >
                    <Badge {...lookOf(category)} size={36} />
                    <Text style={[styles.name, { color: c.text }]}>{category.name}</Text>
                    {!!category.budget && (
                      <Text style={{ fontSize: 14, color: c.muted }}>{formatVnd(category.budget)}/tháng</Text>
                    )}
                    <Icon name="chevron-right" color={c.muted} />
                  </Pressable>
                )}
              </View>
            ))}
          </Card>
        </View>
      </View>
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <Title>Tài khoản</Title>
        <ErrorText>{error}</ErrorText>
        {data && <WalletsCard data={data} />}
        {data && <GoalsCard data={data} />}
        {categoryList(false)}
        {categoryList(true)}
        {data && <RecurringCard data={data} />}
        {data && <EventsCard data={data} />}
        {data && <DebtsCard data={data} />}
        <DailyReminderCard />
        {data && <BackupCard data={data} />}
        {data && <ExportCard data={data} />}
        <View>
          <SectionTitle title="Màu chủ đạo" />
          <Card>
            <View accessibilityRole="radiogroup" style={styles.accents}>
              {(Object.keys(ACCENTS) as Accent[]).map((key) => (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: key === accent }}
                  onPress={() => setAccent(key)}
                  style={styles.accent}
                >
                  <View style={[styles.dot, { backgroundColor: ACCENTS[key][c.dark ? 'dark' : 'light'] }]}>
                    {key === accent && <Icon name="check" color={c.onAccent} />}
                  </View>
                  <Text style={[styles.accentName, { color: c.text, fontWeight: key === accent ? '700' : '400' }]}>
                    {ACCENTS[key].name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Card>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40, gap: 8 },
  accents: { flexDirection: 'row', paddingVertical: 12 },
  accent: { flex: 1, alignItems: 'center', gap: 6 },
  accentName: { fontSize: 12, textAlign: 'center' },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 12 },
  editor: { marginHorizontal: -16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  name: { flex: 1, fontSize: 16, fontWeight: '500' },
});
