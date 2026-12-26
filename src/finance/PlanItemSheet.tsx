import { useState } from 'react';
import { Linking, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '../schedule/date-field';
import { toDate, validateTask } from '../schedule/model';
import { addTask, deleteTask } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { useColors } from '../theme';
import { Badge, Button, Card, Divider, ErrorText, IconButton, Segmented, Sheet, TextButton, Toggle } from '../ui';
import { EntrySheet } from './EntrySheet';
import { useFinance } from './FinanceContext';
import { formatVnd, PLAN_TYPES, type Event, type PlanItem } from './model';
import { MoneyInput } from './MoneyInput';
import { currentPlace } from './place';
import { costOf, mapUrls, perPerson, PLAN_LOOK, removePlanItem, savePlanItem, splitPlace } from './trip';

const TYPES = PLAN_TYPES.map((value) => ({ value, label: PLAN_LOOK[value].label }));

const CATEGORY: Partial<Record<PlanItem['type'], string>> = { go: 'di-lai', eat: 'an-uong' };

/** Mở app bản đồ. Máy không có app thì mở trên trình duyệt. */
export const openMap = (item: PlanItem, trip: string, app: 'google' | 'other' = 'google') =>
  Linking.openURL(mapUrls(item, trip, Platform.OS)[app]);

/** Gỡ các việc đã thêm vào Lịch. */
export async function forgetTasks(items: PlanItem[]) {
  const ids = items.flatMap((x) => x.taskId ?? []);
  for (const id of ids) await deleteTask(id);
  if (ids.length > 0) await syncReminders();
}

/** Thêm hoặc sửa một chỗ trong kế hoạch: loại, tên, địa chỉ, ngày giờ, chi phí, nhắc trong Lịch. */
export function PlanItemSheet({ event, initial, isNew, onClose }: {
  event: Event; initial: PlanItem; isNew: boolean; onClose: () => void;
}) {
  const c = useColors();
  const { data, update } = useFinance();
  const [paying, setPaying] = useState(false);
  const [item, setItem] = useState(initial);
  const [address, setAddress] = useState(() => splitPlace(initial.place).address);
  const [link, setLink] = useState(() => splitPlace(initial.place).link);
  const [locating, setLocating] = useState(false);
  const place = `${address.trim()} ${link}`.trim();
  // shortcut: việc bị xoá bên tab Lịch thì ở đây vẫn hiện bật, tắt rồi bật lại là có; đọc lại Lịch khi có người gặp.
  const [remind, setRemind] = useState(initial.taskId !== undefined);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edit = (change: Partial<PlanItem>) => {
    setItem({ ...item, ...change });
    setError(null);
  };
  const people = event.people ?? 1;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
      onClose();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const task = { title: `${event.name}: ${item.name.trim()}`, day: item.date, time: item.time, repeat: 'none' as const };
      const same = initial.name === item.name && initial.date === item.date && initial.time === item.time;
      const keep = remind && same && initial.taskId !== undefined;
      if (link && !splitPlace(link).link) throw new Error('Link bản đồ phải bắt đầu bằng https://');
      const next = { ...item, place, taskId: keep ? initial.taskId : undefined };
      const wrong = validateTask(task);
      if (wrong) throw new Error(wrong);
      if (remind && !keep && toDate(item.date, item.time) <= new Date()) {
        throw new Error('Giờ này đã qua nên không nhắc được. Hãy đổi giờ hoặc tắt nhắc.');
      }
      update((d) => savePlanItem(d, event.id, next));
      if (keep) return;
      if (remind) {
        const taskId = await addTask(task);
        update((d) => savePlanItem(d, event.id, { ...next, taskId }));
      }
      await forgetTasks([initial]);
      if (remind) await syncReminders();
    });

  const map = (app: 'google' | 'other') =>
    openMap({ ...item, place }, event.name, app).catch(() => setError('Máy chưa mở được app bản đồ.'));
  // Dán cả link vào ô địa chỉ thì tự tách sang ô link.
  const typeAddress = (text: string) => {
    const found = splitPlace(text);
    setAddress(found.link ? found.address : text);
    if (found.link) setLink(found.link);
    setError(null);
  };
  const locate = async () => {
    setLocating(true);
    setError(null);
    try {
      setAddress(await currentPlace());
    } catch (e) {
      setError((e as Error).message);
    }
    setLocating(false);
  };
  const input = [styles.input, { color: c.text }];

  return (
    <Sheet title={isNew ? 'Thêm vào kế hoạch' : 'Sửa kế hoạch'} onClose={onClose} onSave={save} busy={busy}>
      <ErrorText>{error}</ErrorText>
      <Segmented options={TYPES} value={item.type} onChange={(type) => edit({ type })} />
      <Card>
        <View style={styles.row}>
          <Badge icon={PLAN_LOOK[item.type].icon} color={PLAN_LOOK[item.type].color} size={36} />
          <TextInput
            style={input}
            accessibilityLabel="Tên chỗ hoặc việc"
            placeholder="Tên chỗ, ví dụ Khách sạn Mai"
            placeholderTextColor={c.muted}
            value={item.name}
            onChangeText={(name) => edit({ name })}
            maxLength={60}
            autoFocus={isNew}
          />
        </View>
        <Divider />
        <View style={styles.row}>
          <Badge icon="map-marker" color="#A8432F" size={36} />
          <TextInput
            style={input}
            accessibilityLabel="Địa chỉ"
            placeholder="Địa chỉ"
            placeholderTextColor={c.muted}
            value={address}
            onChangeText={typeAddress}
          />
          <IconButton icon="crosshairs-gps" label="Lấy vị trí đang đứng" disabled={locating} onPress={locate} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Badge icon="google-maps" color="#1E7A3C" size={36} />
          <TextInput
            style={input}
            accessibilityLabel="Link Google Maps"
            placeholder="Dán link Google Maps"
            placeholderTextColor={c.muted}
            value={link}
            onChangeText={(text) => setLink(splitPlace(text).link || text.trim())}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
        </View>
        {!!(item.name.trim() || place) && (
          <View style={styles.maps}>
            <TextButton label={link ? 'Mở Google Maps' : 'Tìm trên Google Maps'} onPress={() => map('google')} />
            <TextButton label={Platform.OS === 'android' ? 'App bản đồ khác' : 'Bản đồ Apple'} onPress={() => map('other')} />
          </View>
        )}
      </Card>
      <Card>
        <View style={styles.row}>
          <Text style={[styles.label, { color: c.text }]}>Ngày</Text>
          <DateField mode="date" day={item.date} time={item.time} onDay={(date) => edit({ date })} onTime={() => {}} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Text style={[styles.label, { color: c.text }]}>Giờ</Text>
          <DateField mode="time" day={item.date} time={item.time} onDay={() => {}} onTime={(time) => edit({ time })} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Text style={[styles.label, { color: c.text }]}>Nhắc trong Lịch</Text>
          <Toggle accessibilityLabel="Nhắc trong Lịch" value={remind} onValueChange={setRemind} />
        </View>
      </Card>
      <Card>
        <View style={styles.row}>
          <Text style={[styles.label, { color: c.text }]}>{item.each ? 'Giá mỗi người' : 'Chi phí cả nhóm'}</Text>
          <MoneyInput
            label={item.each ? 'Giá mỗi người' : 'Chi phí cả nhóm'}
            style={[styles.input, styles.money, { color: c.text }]}
            value={item.cost}
            onChange={(cost) => edit({ cost })}
          />
          <Text style={{ fontSize: 16, color: c.text }}>đ</Text>
        </View>
        {people > 1 && (
          <>
            <Divider />
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, color: c.text }}>Tính theo đầu người</Text>
                {item.cost > 0 && (
                  <Text style={{ fontSize: 14, color: c.muted }}>
                    {people} người, {item.each
                      ? `cả nhóm ${formatVnd(costOf(item, people))}`
                      : `mỗi người ${formatVnd(perPerson(item.cost, people))}`}
                  </Text>
                )}
              </View>
              <Toggle
                accessibilityLabel="Tính theo đầu người"
                value={!!item.each}
                onValueChange={(each) => edit({ each })}
              />
            </View>
          </>
        )}
      </Card>
      <Button label="Lưu vào kế hoạch" onPress={save} disabled={busy} />
      {!isNew && <Button soft icon="cash-minus" label="Ghi khoản chi thật" onPress={() => setPaying(true)} />}
      {paying && data && (
        <EntrySheet
          data={data}
          prefill={{
            amount: costOf(item, people), note: item.name.trim(), eventId: event.id,
            categoryId: data.categories.find((x) => x.id === CATEGORY[item.type] && !x.deleted)?.id,
          }}
          onClose={() => setPaying(false)}
        />
      )}
      {!isNew && (
        <View style={styles.maps}>
          {confirming ? (
            <>
              <TextButton
                danger
                label="Xoá hẳn"
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    update((d) => removePlanItem(d, event.id, item.id));
                    await forgetTasks([initial]);
                  })
                }
              />
              <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
            </>
          ) : (
            <TextButton danger label="Xoá khỏi kế hoạch" onPress={() => setConfirming(true)} />
          )}
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 4 },
  label: { flex: 1, fontSize: 16 },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 16 },
  money: { fontSize: 16, fontWeight: '600', textAlign: 'right' },
  maps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 24 },
});
