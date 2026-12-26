import { useState } from 'react';
import { Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Press } from '../motion';
import { addDays, toDate } from '../schedule/model';
import { useColors } from '../theme';
import { Badge, Button, Card, Divider, ErrorText, Icon, IconButton, Row, SectionTitle, Sheet, TextButton } from '../ui';
import { EntryRow } from './EntryRow';
import { useFinance } from './FinanceContext';
import {
  entriesOf, formatDate, formatVnd, newId, removeEvent, saveEvent, shortVnd, toDateString, type Event, type FinanceData, type PlanItem,
} from './model';
import { PackingSheet } from './PackingSheet';
import { forgetTasks, openMap, PlanItemSheet } from './PlanItemSheet';
import { SharesSheet } from './SharesSheet';
import { costOf, perPerson, PLAN_LOOK, planOf, tripText } from './trip';

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];

const entriesIn = (data: FinanceData, id: string) => entriesOf(data).filter((t) => 'kind' in t && t.eventId === id);

const totals = (data: FinanceData, id: string) => {
  const sum = (kind: 'income' | 'expense') =>
    data.transactions.filter((t) => t.eventId === id && t.kind === kind).reduce((total, t) => total + t.amount, 0);
  return { expense: sum('expense'), income: sum('income') };
};

/** Các chuyến đi, sự kiện: kế hoạch, dự tính và tiền đã chi. */
export function EventsCard({ data }: { data: FinanceData }) {
  const c = useColors();
  const [openId, setOpenId] = useState<string | null>(null);
  const events = data.events ?? [];
  const opened = events.find((e) => e.id === openId);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { update } = useFinance();

  const add = () => {
    const id = newId();
    try {
      update((d) => saveEvent(d, { id, name }));
      setName('');
      setError(null);
      setOpenId(id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <View>
      <Card>
        <View style={styles.row}>
          <Badge icon="plus" color="#B0306A" size={36} />
          <TextInput
            style={[styles.flex, styles.input, { color: c.text }]}
            accessibilityLabel="Tên chuyến mới"
            placeholder="Tên chuyến mới"
            placeholderTextColor={c.muted}
            value={name}
            onChangeText={setName}
            onSubmitEditing={add}
            maxLength={30}
          />
          <TextButton label="Lên kế hoạch" onPress={add} disabled={!name.trim()} />
        </View>
        <ErrorText>{error}</ErrorText>
        {events.map((e) => (
          <View key={e.id}>
            <Divider />
            <Press accessibilityRole="button" onPress={() => setOpenId(e.id)} style={styles.row}>
              <Badge icon="bag-suitcase" color="#B0306A" size={36} />
              <View style={styles.flex}>
                <Text style={[styles.text, { color: c.text }]}>{e.name}</Text>
                <TripNote event={e} />
              </View>
              <Text style={[styles.text, { color: c.text }]}>{formatVnd(totals(data, e.id).expense)}</Text>
              <Icon name="chevron-right" color={c.muted} />
            </Press>
          </View>
        ))}
      </Card>
      {opened && <EventSheet event={opened} data={data} onClose={() => setOpenId(null)} />}
    </View>
  );
}

/** Dòng nhỏ dưới tên chuyến: đã kết thúc, hoặc ngày đi và dự tính. */
function TripNote({ event }: { event: Event }) {
  const c = useColors();
  const { days, total } = planOf(event);
  const note = event.ended ? 'Đã kết thúc' : days.length > 0 && `${formatDate(days[0].date)} · dự tính ${shortVnd(total)}`;
  return note ? <Text style={{ fontSize: 14, color: c.muted }}>{note}</Text> : null;
}

function EventSheet({ event, data, onClose }: { event: Event; data: FinanceData; onClose: () => void }) {
  const c = useColors();
  const { update } = useFinance();
  const [name, setName] = useState(event.name);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const entries = entriesIn(data, event.id);
  const { expense, income } = totals(data, event.id);
  const [editing, setEditing] = useState<PlanItem | null>(null);
  const [opened, setOpened] = useState<'packing' | 'shares' | null>(null);
  const { days, total, byType } = planOf(event);
  const people = event.people ?? 1;
  const setPeople = (n: number) => update((d) => saveEvent(d, { ...event, people: n }));
  const split = (amount: number) => people > 1 && amount > 0 && `, mỗi người ${formatVnd(perPerson(amount, people))}`;
  // Chỗ mới lấy ngày của chỗ cuối cùng, vì thường nhập lần lượt theo lịch trình.
  const blank = (): PlanItem => ({
    id: newId(), type: days.length > 0 ? 'eat' : 'go', name: '', place: '', time: '08:00', cost: 0,
    date: days.at(-1)?.date ?? addDays(toDateString(new Date()), 1),
  });

  const save = (change: Partial<Event>) => {
    try {
      update((d) => saveEvent(d, { ...event, name, ...change }));
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <Sheet title="Chuyến đi, sự kiện" closeLabel="Đóng" onClose={onClose} onSave={() => save({})}>
      <ErrorText>{error}</ErrorText>
      <Card>
        <TextInput
          style={[styles.name, { color: c.text }]}
          accessibilityLabel="Tên chuyến đi hoặc sự kiện"
          value={name}
          onChangeText={setName}
          maxLength={30}
        />
        <Divider />
        <View style={styles.row}>
          <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Số người</Text>
          <IconButton icon="minus" label="Bớt một người" disabled={people <= 1} onPress={() => setPeople(people - 1)} />
          <Text accessibilityLabel={`${people} người`} style={[styles.people, { color: c.text }]}>{people}</Text>
          <IconButton icon="plus" label="Thêm một người" disabled={people >= 99} onPress={() => setPeople(people + 1)} />
        </View>
        <Divider />
        {!event.ended && (
          <>
            <View style={styles.row}>
              <Text style={[styles.flex, { fontSize: 16, color: c.text }]}>Khoản mới tự gắn vào chuyến này</Text>
              <Switch
                accessibilityLabel="Khoản mới tự gắn vào chuyến này"
                value={data.travelId === event.id}
                onValueChange={(on) => update((d) => ({ ...d, travelId: on ? event.id : undefined }))}
                trackColor={{ true: c.accent }}
              />
            </View>
            <Divider />
          </>
        )}
        <View style={styles.total}>
          {total > 0 && (
            <>
              <Text style={{ fontSize: 14, color: c.muted }}>Dự tính cả nhóm</Text>
              <Text style={[styles.big, { color: c.text }]}>{formatVnd(total)}</Text>
              {people > 1 && (
                <Text style={[styles.text, { color: c.accent }]}>Mỗi người {formatVnd(perPerson(total, people))}</Text>
              )}
              <Text style={{ fontSize: 14, color: c.muted }}>
                {byType.map((x) => `${PLAN_LOOK[x.type].label} ${shortVnd(x.cost)}`).join(' · ')}
              </Text>
            </>
          )}
          <Text style={{ fontSize: 14, color: c.text }}>
            Đã chi {formatVnd(expense)}
            {split(expense)}
            {income > 0 && `, đã thu ${formatVnd(income)}`}
          </Text>
        </View>
      </Card>
      {days.map((day) => (
        <View key={day.date}>
          <SectionTitle
            title={`Ngày ${Math.round((toDate(day.date).getTime() - toDate(days[0].date).getTime()) / 86_400_000) + 1} · ${WEEKDAYS[toDate(day.date).getDay()]}, ${formatDate(day.date).slice(0, 5)}`}
            right={day.cost > 0 && <Text style={{ fontSize: 14, color: c.muted }}>{shortVnd(day.cost)}</Text>}
          />
          <Card>
            {day.items.map((x, i) => (
              <View key={x.id}>
                {i > 0 && <Divider />}
                <View style={styles.row}>
                  <Press accessibilityRole="button" onPress={() => setEditing(x)} style={[styles.row, styles.flex]}>
                    <Badge icon={PLAN_LOOK[x.type].icon} color={PLAN_LOOK[x.type].color} size={36} />
                    <View style={styles.flex}>
                      <Text style={[styles.text, { color: c.text }]}>{x.name}</Text>
                      <Text numberOfLines={1} style={{ fontSize: 14, color: c.muted }}>
                        {[x.time, x.cost > 0 && formatVnd(costOf(x, people)), !/https?:/i.test(x.place) && x.place].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </Press>
                  <IconButton
                    icon="google-maps"
                    label={`Mở bản đồ ${x.name}`}
                    onPress={() => openMap(x, event.name).catch(() => setError('Máy chưa mở được app bản đồ.'))}
                  />
                </View>
              </View>
            ))}
          </Card>
        </View>
      ))}
      <Button soft icon="plus" label="Thêm chỗ ăn, ngủ, chơi" onPress={() => setEditing(blank())} />
      <Card>
        <Row
          label="Đồ cần mang"
          icon="bag-checked"
          color="#1E7A3C"
          value={event.packing?.length ? `${event.packing.filter((x) => x.done).length}/${event.packing.length}` : undefined}
          onPress={() => setOpened('packing')}
        />
        <Divider />
        <Row
          label="Chia tiền"
          icon="account-group"
          color="#6A4BB0"
          value={event.shares?.length ? `${event.shares.length} người` : undefined}
          onPress={() => setOpened('shares')}
        />
      </Card>
      <SectionTitle title="Các khoản đã ghi" />
      <Card>
        {entries.length === 0 && <Text style={[styles.empty, { color: c.muted }]}>Chưa có khoản nào.</Text>}
        {entries.map((t, i) => (
          <View key={t.id}>
            {i > 0 && <Divider />}
            <EntryRow entry={t} data={data} />
          </View>
        ))}
      </Card>
      <View style={styles.actions}>
        {confirming ? (
          <>
            <Text style={{ fontSize: 14, color: c.text }}>Xoá cả kế hoạch? Các khoản đã ghi vẫn giữ nguyên.</Text>
            <TextButton
              danger
              label="Xoá hẳn"
              onPress={() => {
                update((d) => removeEvent(d, event.id));
                forgetTasks(event.plan ?? []).catch(() => {}); // lần mở Lịch sau tự đặt lại lời nhắc
                onClose();
              }}
            />
            <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
          </>
        ) : (
          <>
            {days.length > 0 && (
              <TextButton
                label="Gửi kế hoạch"
                onPress={() => Share.share({ message: tripText(event) }).catch(() => setError('Máy này chưa gửi được.'))}
              />
            )}
            <TextButton label={event.ended ? 'Mở lại' : 'Kết thúc'} onPress={() => save({ ended: !event.ended })} />
            <TextButton danger label="Xoá" onPress={() => setConfirming(true)} />
          </>
        )}
      </View>
      {opened === 'packing' && <PackingSheet event={event} onClose={() => setOpened(null)} />}
      {opened === 'shares' && <SharesSheet event={event} spent={expense} onClose={() => setOpened(null)} />}
      {editing && (
        <PlanItemSheet
          event={event}
          initial={editing}
          isNew={!event.plan?.some((x) => x.id === editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  empty: { fontSize: 14, paddingVertical: 16, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6 },
  text: { fontSize: 16, fontWeight: '600' },
  name: { fontSize: 16, fontWeight: '600', minHeight: 50 },
  total: { paddingVertical: 14, gap: 4 },
  big: { fontSize: 26, fontWeight: '700' },
  people: { fontSize: 18, fontWeight: '700', minWidth: 28, textAlign: 'center' },
  input: { fontSize: 16, minHeight: 48 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
});
