import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { hasAccounts } from '../account/config';
import { ProfilePage, ProfileRow, SignOutButton } from '../account/ProfilePage';
import { KindsCard } from '../schedule/KindsCard';
import { ReminderCard } from '../summary/ReminderCard';
import { Press } from '../motion';
import { ACCENTS, MODES, palette, TONES, useAccent, useColors, type Accent } from '../theme';
import {
  Button, Card, Divider, ErrorText, Icon, Row, Screen, SectionTitle, Segmented, Sheet, TAB_SPACE, TextButton, Tile, Title, type IconName,
} from '../ui';
import { current, openBook } from './books';
import { BooksCard } from './BooksCard';
import { lookOf } from './category-look';
import { CategoryEditor } from './CategoryEditor';
import { DailyReminderCard } from './DailyReminderCard';
import { DebtsCard } from './DebtsCard';
import { EventsCard } from './EventsCard';
import { ExportCard } from './ExportCard';
import { useFinance } from './FinanceContext';
import { GoalsCard } from './GoalsCard';
import { HomeSettings } from './HomeSettings';
import { ImportCard } from './ImportCard';
import { InterestCard } from './InterestCard';
import { debtsByPerson, formatVnd, inTree, rootOf, setMonthBudget, setWeekBudget, shownVnd, toDateString, totalBalance, type FinanceData } from './model';
import { MoneyInput } from './MoneyInput';
import { RecurringCard } from './RecurringCard';
import { SettingsCard } from './SettingsCard';
import { ShoppingCard } from './ShoppingCard';
import { binOf } from './trash';
import { TrashCard } from './TrashCard';
import { BackupCard } from '../account/BackupCard';
import { backupName } from '../account/plan';
import { UpdateCard } from './UpdateCard';
import { WalletsCard } from './WalletsCard';

type Page = { id: string; title: string; icon: IconName; color: string; value?: string; body: ReactNode };

/** Danh mục các phần quản lý, mỗi phần là một dòng, chạm vào mới mở. */
export function AccountScreen() {
  const { accent } = useAccent();
  const { data, error, update } = useFinance();
  // Mục đang mở nằm trên đường dẫn, để màn hình khác và thông báo mở thẳng được, ví dụ /tai-khoan?mo=debts.
  const { mo, so } = useLocalSearchParams<{ mo?: string; so?: string }>();
  const open = (id: string | undefined) => router.setParams({ mo: id });
  // Thông báo hẹn trả nợ kèm `so` là sổ có khoản nợ đó.
  const ready = !!data;
  useEffect(() => {
    if (!so || !ready) return;
    update((d) => openBook(d, so, toDateString(new Date())));
    router.setParams({ so: undefined });
  }, [so, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const count = (n: number | undefined, unit?: string) => (n ? `${n} ${unit ?? ''}`.trim() : unit && 'Chưa có');
  const groups: { title: string; tiles?: boolean; pages: Page[] }[] = [
    ...(data
      ? [
          {
            title: 'Tiền của tôi',
            tiles: true,
            pages: [
              {
                id: 'wallets', title: 'Ví và quỹ', icon: 'wallet', color: '#A65A00', value: shownVnd(data, totalBalance(data)),
                body: <><WalletsCard data={data} /><GoalsCard data={data} /></>,
              },
              {
                id: 'books', title: 'Sổ thu chi', icon: 'notebook', color: '#1E7A3C', value: current(data).name,
                body: <BooksCard data={data} />,
              },
              {
                id: 'debts', title: 'Vay nợ', icon: 'handshake', color: '#6A4BB0', value: count(debtsByPerson(data).length, 'người'),
                body: <DebtsCard data={data} />,
              },
              {
                id: 'recurring', title: 'Khoản lặp lại', icon: 'calendar-sync', color: '#1E7A3C', value: count(data.recurring?.length, 'khoản'),
                body: <RecurringCard data={data} />,
              },
              {
                id: 'events', title: 'Chuyến đi, sự kiện', icon: 'bag-suitcase', color: '#B0306A', value: count(data.events?.length, 'chuyến'),
                body: <EventsCard data={data} />,
              },
              {
                id: 'shopping', title: 'Cần mua', icon: 'cart', color: '#1B6CB0', value: count(data.shopping?.length, 'món'),
                body: <ShoppingCard data={data} />,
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
              { id: 'task-kinds', title: 'Nhóm việc', icon: 'tag', color: '#1B6CB0', body: <KindsCard /> },
            ] satisfies Page[],
          },
        ]
      : []),
    {
      title: 'Công cụ và dữ liệu',
      pages: [
        { id: 'interest', title: 'Tính lãi', icon: 'percent', color: '#A65A00', body: <InterestCard /> },
        ...(data
          ? [
              ...(hasAccounts() ? [{ id: 'backup', title: 'Sao lưu', icon: 'cloud-sync' as const, color: '#1B6CB0', value: backupName(data.backupEvery ?? 0), body: <BackupCard data={data} /> }] : []),
              { id: 'export', title: 'Nhập, xuất file', icon: 'file-export' as const, color: '#1E7A3C', body: <><ImportCard data={data} /><ExportCard data={data} /></> },
              { id: 'trash', title: 'Thùng rác', icon: 'delete-restore' as const, color: '#A8432F', value: count((data.trash?.length ?? 0) + binOf(data).length), body: <TrashCard data={data} /> },
            ]
          : []),
      ],
    },
    {
      title: 'Ứng dụng',
      pages: [
        {
          id: 'reminders', title: 'Nhắc nhở', icon: 'bell', color: '#1B6CB0',
          body: <><DailyReminderCard /><ReminderCard /></>,
        },
        { id: 'accent', title: 'Màu và nền', icon: 'palette', color: '#B0306A', value: ACCENTS[accent].name, body: <Accents /> },
        ...(data
          ? [
              { id: 'home', title: 'Xếp Trang chủ', icon: 'home' as const, color: '#6A4BB0', body: <HomeSettings data={data} /> },
              { id: 'settings', title: 'Cài đặt', icon: 'cog' as const, color: '#4F6470', body: <SettingsCard data={data} /> },
            ]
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
        {hasAccounts() && <ProfileRow onPress={() => open('profile')} />}
        {groups.map((group) => (
          <View key={group.title}>
            <SectionTitle title={group.title} />
            {group.tiles ? (
              <View style={styles.tiles}>
                {group.pages.map((page) => (
                  <Tile key={page.id} label={page.title} icon={page.icon} color={page.color} value={page.value} onPress={() => open(page.id)} />
                ))}
              </View>
            ) : (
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
            )}
          </View>
        ))}
        <SignOutButton />
      </ScrollView>
      {mo === 'profile' && hasAccounts() && (
        <Sheet title="Tài khoản của tôi" onClose={() => open(undefined)}>
          <ProfilePage />
        </Sheet>
      )}
      {opened && (
        <Sheet title={opened.title} onClose={() => open(undefined)}>
          {opened.body}
        </Sheet>
      )}
    </Screen>
  );
}

const BUDGETS = [
  { key: 'budget', label: 'Ngân sách cả tháng', set: setMonthBudget },
  { key: 'weekBudget', label: 'Ngân sách cả tuần', set: setWeekBudget },
] as const;

function CategoryList({ data, income }: { data: FinanceData; income: boolean }) {
  const [editing, setEditing] = useState<string | null>(null); // id khoản nhỏ, 'new', hoặc key của BUDGETS
  const { update } = useFinance();
  const stop = () => setEditing(null);
  return (
    <View style={styles.list}>
      {editing === 'new' && <CategoryEditor income={income} onSaved={stop} onCancel={stop} />}
      {!editing && <Button soft icon="plus" label="Thêm khoản" onPress={() => setEditing('new')} />}
      {!income && (
        <Card>
          {BUDGETS.map(({ key, label, set }, i) => (
            <View key={key}>
              {i > 0 && <Divider />}
              {editing === key ? (
                <BudgetEditor label={label} budget={data[key] ?? 0} onSave={(amount) => update((d) => set(d, amount))} onDone={stop} />
              ) : (
                <Row
                  label={label}
                  icon={i ? 'calendar-week' : 'chart-pie'}
                  color="#1B6CB0"
                  value={data[key] ? formatVnd(data[key]) : 'Chưa đặt'}
                  onPress={() => !editing && setEditing(key)}
                />
              )}
            </View>
          ))}
        </Card>
      )}
      <Card>
        {inTree(data.categories.filter((x) => !x.deleted && !!x.income === income)).map((category, i) => (
          <View key={category.id} style={rootOf(data.categories, category.id) !== category.id && editing !== category.id && styles.child}>
            {i > 0 && <Divider />}
            {editing === category.id ? (
              <View style={styles.editor}>
                <CategoryEditor category={category} onSaved={stop} onCancel={stop} />
              </View>
            ) : (
              <Row
                {...lookOf(category)}
                label={category.name}
                value={[category.budget && `${formatVnd(category.budget)}/tháng`, category.weekBudget && `${formatVnd(category.weekBudget)}/tuần`].filter(Boolean).join(', ') || undefined}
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

function BudgetEditor(props: { label: string; budget: number; onSave: (amount: number) => void; onDone: () => void }) {
  const c = useColors();
  const [amount, setAmount] = useState(props.budget);
  return (
    <View style={styles.month}>
      <Text style={{ fontSize: 14, color: c.muted }}>{props.label}, tính mọi khoản chi (để trống nếu không đặt)</Text>
      <View style={styles.money}>
        <MoneyInput
          label={props.label}
          style={[styles.input, { color: c.text, backgroundColor: c.background }]}
          value={amount}
          onChange={setAmount}
          autoFocus
        />
        <Text style={{ fontSize: 16, color: c.text }}>đ</Text>
      </View>
      <Button
        label="Lưu ngân sách"
        onPress={() => {
          props.onSave(amount);
          props.onDone();
        }}
      />
      <View style={{ alignItems: 'center' }}>
        <TextButton label="Huỷ" onPress={props.onDone} />
      </View>
    </View>
  );
}

function Accents() {
  const { accent, setAccent, mode, setMode, tone, setTone, colors: c } = useAccent();
  const swatches = (list: { id: string; name: string; color: string }[], value: string, onPick: (id: string) => void) => (
    <Card>
      <View accessibilityRole="radiogroup" style={styles.accents}>
        {list.map(({ id, name, color }) => (
          <Press key={id} accessibilityRole="radio" accessibilityState={{ checked: id === value }} onPress={() => onPick(id)} style={styles.accent}>
            <View style={[styles.dot, { backgroundColor: color, borderColor: id === value ? c.accent : c.line }]}>
              {id === value && <Icon name="check" color={list === tones ? c.accent : c.onAccent} />}
            </View>
            <Text numberOfLines={1} style={[styles.accentName, { color: c.text, fontWeight: id === value ? '700' : '400' }]}>{name}</Text>
          </Press>
        ))}
      </View>
    </Card>
  );
  const accents = (Object.keys(ACCENTS) as Accent[]).map((id) => ({ id, name: ACCENTS[id].name, color: ACCENTS[id][c.dark ? 'dark' : 'light'] }));
  const tones = Object.keys(TONES).map((id) => ({ id, name: TONES[id].name, color: palette(accent, c.dark, id).background }));
  return (
    <View style={styles.list}>
      <Segmented options={MODES} value={mode} onChange={setMode} />
      <View>
        <SectionTitle title="Màu nền" />
        {swatches(tones, tone, setTone)}
      </View>
      <View>
        <SectionTitle title="Màu chính" />
        {swatches(accents, accent, (id) => setAccent(id as Accent))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 + TAB_SPACE, gap: 8 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  accents: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, paddingVertical: 12 },
  accent: { width: '25%', alignItems: 'center', gap: 6 },
  accentName: { fontSize: 12, textAlign: 'center' },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  list: { gap: 12 },
  month: { paddingTop: 12, gap: 12 },
  money: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 10, paddingHorizontal: 14, fontSize: 16 },
  child: { marginLeft: 28 },
  editor: { marginHorizontal: -16 },
});
