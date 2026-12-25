import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ReminderCard } from '../summary/ReminderCard';
import { ACCENTS, useAccent, type Accent } from '../theme';
import {
  Button, Card, Divider, ErrorText, Icon, Row, Screen, SectionTitle, Sheet, TAB_SPACE, Title, type IconName,
} from '../ui';
import { lookOf } from './category-look';
import { CategoryEditor } from './CategoryEditor';
import { DailyReminderCard } from './DailyReminderCard';
import { DebtsCard } from './DebtsCard';
import { EventsCard } from './EventsCard';
import { ExportCard } from './ExportCard';
import { useFinance } from './FinanceContext';
import { GoalsCard } from './GoalsCard';
import { debtsByPerson, formatVnd, totalBalance, type FinanceData } from './model';
import { RecurringCard } from './RecurringCard';
import { UpdateCard } from './UpdateCard';
import { WalletsCard } from './WalletsCard';

type Page = { id: string; title: string; icon: IconName; color: string; value?: string; body: ReactNode };

/** Danh mục các phần quản lý, mỗi phần là một dòng, chạm vào mới mở. */
export function AccountScreen() {
  const { accent } = useAccent();
  const { data, error } = useFinance();
  // Mục đang mở nằm trên đường dẫn, để màn hình khác và thông báo mở thẳng được, ví dụ /tai-khoan?mo=debts.
  const { mo } = useLocalSearchParams<{ mo?: string }>();
  const open = (id: string | undefined) => router.setParams({ mo: id });

  const count = (n: number | undefined) => (n ? String(n) : undefined);
  const groups: { title: string; pages: Page[] }[] = [
    ...(data
      ? [
          {
            title: 'Tiền của tôi',
            pages: [
              {
                id: 'wallets', title: 'Ví và quỹ', icon: 'wallet', color: '#A65A00', value: formatVnd(totalBalance(data)),
                body: <><WalletsCard data={data} /><GoalsCard data={data} /></>,
              },
              {
                id: 'debts', title: 'Vay nợ', icon: 'handshake', color: '#6A4BB0', value: count(debtsByPerson(data).length),
                body: <DebtsCard data={data} />,
              },
              {
                id: 'recurring', title: 'Khoản lặp lại', icon: 'calendar-sync', color: '#1E7A3C', value: count(data.recurring?.length),
                body: <RecurringCard data={data} />,
              },
              {
                id: 'events', title: 'Chuyến đi, sự kiện', icon: 'bag-suitcase', color: '#B0306A', value: count(data.events?.length),
                body: <EventsCard data={data} />,
              },
            ] satisfies Page[],
          },
          {
            title: 'Phân loại',
            pages: [
              {
                id: 'expense', title: 'Khoản chi và ngân sách', icon: 'shape', color: '#A8432F',
                body: <CategoryList data={data} income={false} />,
              },
              {
                id: 'income', title: 'Mục thu', icon: 'cash-plus', color: '#1E7A3C',
                body: <CategoryList data={data} income />,
              },
            ] satisfies Page[],
          },
        ]
      : []),
    {
      title: 'Ứng dụng',
      pages: [
        {
          id: 'reminders', title: 'Nhắc nhở', icon: 'bell', color: '#1B6CB0',
          body: <><DailyReminderCard /><ReminderCard /></>,
        },
        { id: 'accent', title: 'Màu chủ đạo', icon: 'palette', color: '#B0306A', value: ACCENTS[accent].name, body: <Accents /> },
        ...(data
          ? [{ id: 'export', title: 'Xuất file Excel', icon: 'file-export' as const, color: '#4F6470', body: <ExportCard data={data} /> }]
          : []),
        { id: 'update', title: 'Cập nhật app', icon: 'refresh', color: '#1E7A3C', body: <UpdateCard /> },
      ],
    },
  ];
  const opened = groups.flatMap((g) => g.pages).find((p) => p.id === mo);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Title>Tài khoản</Title>
        <ErrorText>{error}</ErrorText>
        {groups.map((group) => (
          <View key={group.title}>
            <SectionTitle title={group.title} />
            <Card>
              {group.pages.map((page, i) => (
                <View key={page.id}>
                  {i > 0 && <Divider />}
                  <Row
                    label={page.title}
                    icon={page.icon}
                    color={page.color}
                    value={page.value}
                    onPress={() => open(page.id)}
                  />
                </View>
              ))}
            </Card>
          </View>
        ))}
      </ScrollView>
      {opened && (
        <Sheet title={opened.title} closeLabel="Đóng" onClose={() => open(undefined)}>
          {opened.body}
        </Sheet>
      )}
    </Screen>
  );
}

function CategoryList({ data, income }: { data: FinanceData; income: boolean }) {
  const [editing, setEditing] = useState<string | null>(null); // id khoản nhỏ, hoặc 'new'
  const stop = () => setEditing(null);
  return (
    <View style={styles.list}>
      {editing === 'new' && <CategoryEditor income={income} onSaved={stop} onCancel={stop} />}
      {!editing && <Button soft icon="plus" label="Thêm khoản" onPress={() => setEditing('new')} />}
      <Card>
        {data.categories.filter((x) => !x.deleted && !!x.income === income).map((category, i) => (
          <View key={category.id}>
            {i > 0 && <Divider />}
            {editing === category.id ? (
              <View style={styles.editor}>
                <CategoryEditor category={category} onSaved={stop} onCancel={stop} />
              </View>
            ) : (
              <Row
                {...lookOf(category)}
                label={category.name}
                value={category.budget ? `${formatVnd(category.budget)}/tháng` : undefined}
                // Đang sửa dở thì phải Lưu hoặc Huỷ trước, để không mất phần đang nhập.
                onPress={() => !editing && setEditing(category.id)}
              />
            )}
          </View>
        ))}
      </Card>
    </View>
  );
}

function Accents() {
  const { accent, setAccent, colors: c } = useAccent();
  return (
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
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 + TAB_SPACE, gap: 8 },
  accents: { flexDirection: 'row', paddingVertical: 12 },
  accent: { flex: 1, alignItems: 'center', gap: 6 },
  accentName: { fontSize: 12, textAlign: 'center' },
  dot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 12 },
  editor: { marginHorizontal: -16 },
});
