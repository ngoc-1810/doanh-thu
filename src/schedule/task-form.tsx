import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { CheckList } from '../CheckList';
import { Press } from '../motion';
import { useColors } from '../theme';
import { Card, Divider, ErrorText, Icon, Segmented, Sheet, TextButton, Toggle } from '../ui';
import { DateField } from './date-field';
import { KindPicker, useKinds } from './kinds';
import { lunarOf } from './lunar';
import { addDays, repeatName, skipDay, stepDone, stepsOf, stepsText, toDate, toDay, validateTask, weekdaysOf, type Day, type Repeat, type Step } from './model';
import { readTask, type QuickTask } from './quick';
import type { TaskInput } from './store';
import { WEEKDAYS } from './WeekSheet';

type Props = {
  initial: TaskInput;
  /** Buổi đang xem của việc lặp, để cho nghỉ hoặc dời riêng buổi này. */
  on?: Day;
  /** Có khi đang sửa việc cũ, không có khi thêm mới. */
  onDelete?: () => Promise<void>;
  /** Có `moved` thì `input` là buổi học bù của ngày đó, việc gốc giữ nguyên. */
  onSave: (input: TaskInput, moved?: Day) => Promise<void>;
  /** Lưu thành việc mới, việc gốc giữ nguyên. Có khi đang sửa việc cũ. */
  onCopy?: (input: TaskInput) => Promise<void>;
  onClose: () => void;
};

const REPEATS = [
  { value: 'none', label: 'Không' },
  { value: 'daily', label: 'Ngày' },
  { value: 'weekly', label: 'Tuần' },
  { value: 'monthly', label: 'Tháng' },
  { value: 'yearly', label: 'Năm' },
] as const;
const EARLY = [
  { value: '0', label: 'Không' },
  { value: '10', label: '10 phút' },
  { value: '60', label: '1 giờ' },
  { value: '1440', label: '1 ngày' },
] as const;
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const weekly = (days: number[]): Repeat => `weekly:${days.join(',')}`;

/** Gợi ý giờ xong: một giờ sau, không quá nửa đêm. */
const hourLater = (time: string) =>
  time >= '23:00' ? '23:59' : `${String(Number(time.slice(0, 2)) + 1).padStart(2, '0')}${time.slice(2)}`;

const foundText = ({ time, end, day, repeat }: QuickTask) =>
  [
    time && (end ? `${time} đến ${end}` : time),
    day && `${WEEKDAYS[toDate(day).getDay()].toLowerCase()} ${day.slice(5).split('-').reverse().join('/')}`,
    repeat && `lặp ${repeatName(repeat).replace('Hằng', 'hằng')}`,
  ].filter(Boolean).join(', ');

export function TaskForm({ initial, on, onDelete, onSave, onCopy, onClose }: Props) {
  const c = useColors();
  const hasKinds = useKinds().length > 0;
  const [task, setTask] = useState(initial);
  const [step, setStep] = useState(''); // bước đang gõ, chưa bấm Thêm
  const [moved, setMoved] = useState<Day>(); // đang dời buổi này sang ngày khác
  const [copied, setCopied] = useState(false); // đang chép thành việc mới
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const text = { color: c.text, fontSize: 16 };

  const days = weekdaysOf(task.repeat);
  const isLunar = task.repeat.startsWith('lunar-');
  const cycle = (task.repeat.startsWith('weekly') ? 'weekly' : task.repeat.replace('lunar-', '')) as (typeof REPEATS)[number]['value'];
  const byDate = cycle === 'monthly' || cycle === 'yearly';
  const lunar = lunarOf(task.day);
  const skips = task.skips?.split(',').filter(Boolean) ?? [];
  const steps = stepsOf(task.steps);
  const setSteps = (next: Step[]) => edit({ steps: stepsText(next) });
  const withTyped = () => (step.trim() ? [...steps, { name: step, done: '' }] : steps);
  const short = (day: Day) => day.slice(5).split('-').reverse().join('/');

  const found = onDelete ? null : readTask(task.title, toDay(new Date()));

  const edit = (change: Partial<TaskInput>) => {
    setTask({ ...task, ...change });
    setError(null);
  };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      setError('Chưa thực hiện được. Hãy thử lại.');
      setBusy(false);
    }
  };
  const save = () => {
    const problem = validateTask(task.repeat === 'none' ? { ...task, until: '' } : task);
    if (problem) setError(problem);
    else {
      // Từ việc lặp thành việc một lần (đổi hẳn hoặc dời một buổi) thì chỉ giữ dấu tích của buổi đang xem.
      const single = initial.repeat !== 'none' && task.repeat === 'none';
      const kept = withTyped().map((s) => (single && s.done !== on ? { ...s, done: '' } : s));
      const input = { ...task, steps: stepsText(kept) };
      run(() => (copied && onCopy ? onCopy(input) : onSave(input, moved)));
    }
  };

  return (
    <Sheet title={moved ? `Dời buổi ${short(moved)}` : copied ? 'Chép việc' : onDelete ? 'Sửa việc' : 'Thêm việc'} onClose={onClose} onSave={save} busy={busy}>
      <Card>
        <TextInput
          accessibilityLabel="Tên việc"
          placeholder="Ví dụ: thi vĩ mô 8h30 thứ 6"
          placeholderTextColor={c.muted}
          autoFocus={!onDelete}
          value={task.title}
          onChangeText={(title) => edit({ title })}
          style={[text, styles.input]}
        />
        {found && (
          <Press
            accessibilityRole="button"
            onPress={() => edit({ ...found, end: found.end ?? (found.time ? '' : task.end) })}
            style={styles.found}
          >
            <Icon name="lightning-bolt" color={c.accent} size={20} />
            <Text style={{ flex: 1, fontSize: 14, fontWeight: '600', color: c.accent }}>Đặt {foundText(found)}</Text>
          </Press>
        )}
        <Divider />
        <TextInput
          accessibilityLabel="Ghi chú"
          placeholder="Ghi chú"
          placeholderTextColor={c.muted}
          value={task.note}
          onChangeText={(note) => edit({ note })}
          multiline
          maxLength={300}
          style={[text, styles.input, styles.note]}
        />
      </Card>
      <CheckList
        label="Bước nhỏ"
        placeholder="Thêm bước nhỏ"
        text={step}
        onText={setStep}
        onAdd={() => {
          setSteps(withTyped());
          setStep('');
        }}
        items={steps.map((s) => ({ name: s.name, done: stepDone(task, s, on ?? task.day) }))}
        // Mở việc lặp từ danh sách Mọi việc thì không biết là buổi nào nên không tích.
        onToggle={
          on || task.repeat === 'none'
            ? (i) => setSteps(steps.map((s, j) => (j !== i ? s : { ...s, done: stepDone(task, s, on ?? task.day) ? '' : (on ?? task.day) })))
            : undefined
        }
        onRemove={(i) => setSteps(steps.filter((_, j) => j !== i))}
      />
      <Card>
        {(['date', 'time'] as const).map((mode) => (
          <View key={mode}>
            <View style={styles.row}>
              <Text style={text}>{mode === 'time' ? 'Giờ' : task.repeat === 'none' ? 'Ngày' : 'Bắt đầu từ ngày'}</Text>
              <DateField
                mode={mode}
                day={task.day}
                time={task.time}
                onDay={(day) => edit({ day })}
                onTime={(time) => edit({ time })}
              />
            </View>
            <Divider />
          </View>
        ))}
        <View style={styles.row}>
          <Text style={[text, { flex: 1 }]}>Giờ xong</Text>
          {!!task.end && (
            <DateField mode="time" day={task.day} time={task.end} onDay={() => {}} onTime={(end) => edit({ end })} />
          )}
          <Toggle
            accessibilityLabel="Có giờ xong"
            value={!!task.end}
            onValueChange={(on) => edit({ end: on ? hourLater(task.time) : '' })}
          />
        </View>
        <Divider />
        <View style={styles.repeat}>
          <Text style={text}>Lặp lại</Text>
          <Segmented
            options={REPEATS}
            value={cycle}
            onChange={(r) => edit({ repeat: r === 'weekly' ? weekly([toDate(task.day).getDay()]) : r })}
          />
          {task.repeat.startsWith('weekly') && (
            <View style={styles.week}>
              {WEEK.map((d) => {
                const checked = days.includes(d);
                return (
                  <Press
                    key={d}
                    accessibilityRole="checkbox"
                    accessibilityLabel={d === 0 ? 'Chủ nhật' : `Thứ ${d + 1}`}
                    accessibilityState={{ checked }}
                    onPress={() => edit({ repeat: weekly(checked ? days.filter((x) => x !== d) : [...days, d]) })}
                    style={[styles.day, { backgroundColor: checked ? c.accent : c.field }]}
                  >
                    <Text style={{ fontSize: 14, fontWeight: '600', color: checked ? c.onAccent : c.text }}>
                      {repeatName(weekly([d]))}
                    </Text>
                  </Press>
                );
              })}
            </View>
          )}
          {byDate && (
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={text}>Theo âm lịch</Text>
                <Text style={{ fontSize: 14, color: c.muted }}>
                  {cycle === 'monthly' ? `Ngày ${lunar.day} âm mỗi tháng` : `Ngày ${lunar.day}/${lunar.month} âm mỗi năm`}
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Theo âm lịch"
                value={isLunar}
                onValueChange={(on) => edit({ repeat: on ? `lunar-${cycle}` : cycle })}
              />
            </View>
          )}
          {task.repeat === 'monthly' && Number(task.day.slice(8)) > 28 && (
            <Text style={{ fontSize: 14, color: c.muted }}>Tháng ngắn hơn thì nhắc vào ngày cuối tháng.</Text>
          )}
          {task.repeat !== 'none' && (
            <View style={styles.row}>
              <Text style={[text, { flex: 1 }]}>Kết thúc</Text>
              {!!task.until && (
                <DateField mode="date" day={task.until} time="00:00" onDay={(until) => edit({ until })} onTime={() => {}} />
              )}
              <Toggle
                accessibilityLabel="Có ngày kết thúc"
                value={!!task.until}
                onValueChange={(on) => edit({ until: on ? addDays(task.day, 105) : '' })} // 15 tuần, dài bằng một học kỳ
              />
            </View>
          )}
          {task.repeat !== 'none' && skips.length > 0 && (
            <View style={styles.row}>
              <Text style={{ flex: 1, fontSize: 14, color: c.muted }}>Nghỉ: {skips.map(short).join(', ')}</Text>
              <TextButton label="Bỏ nghỉ" onPress={() => edit({ skips: '' })} />
            </View>
          )}
          {on && task.repeat !== 'none' && !skips.includes(on) && (
            <View style={styles.actions}>
              <TextButton label={`Nghỉ buổi ${short(on)}`} onPress={() => edit({ skips: skipDay(task.skips, on) })} />
              <TextButton
                label="Dời buổi này"
                onPress={() => {
                  setMoved(on);
                  edit({ ...initial, day: on, repeat: 'none', until: '', skips: '' });
                }}
              />
            </View>
          )}
        </View>
        <Divider />
        {hasKinds && (
          <>
            <View style={styles.repeat}>
              <Text style={text}>Nhóm</Text>
              <KindPicker value={task.kind} onChange={(kind) => edit({ kind })} />
            </View>
            <Divider />
          </>
        )}
        <View style={styles.repeat}>
          <Text style={text}>Nhắc trước</Text>
          <Segmented
            options={EARLY}
            value={`${task.early ?? 0}` as (typeof EARLY)[number]['value']}
            onChange={(early) => edit({ early: Number(early) })}
          />
        </View>
        <Divider />
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={text}>Gấp</Text>
            <Text style={{ fontSize: 14, color: c.muted }}>Reo như báo thức, kể cả khi máy im lặng</Text>
          </View>
          <Toggle accessibilityLabel="Gấp" value={!!task.urgent} onValueChange={(on) => edit({ urgent: on ? 1 : 0 })} />
        </View>
        <Divider />
        <View style={styles.row}>
          <Text style={[text, { flex: 1 }]}>Đếm ngược ở Trang chủ</Text>
          <Toggle
            accessibilityLabel="Đếm ngược ở Trang chủ"
            value={!!task.pin}
            onValueChange={(on) => edit({ pin: on ? 1 : 0 })}
          />
        </View>
      </Card>
      <ErrorText>{error}</ErrorText>
      {onDelete && !moved && !copied && (
        <View style={{ alignItems: 'center' }}>
          {onCopy && !confirming && (
            <TextButton
              label="Chép thành việc mới"
              onPress={() => {
                setCopied(true);
                // Bản chép bắt đầu lại từ đầu: chưa tích bước nào, chưa nghỉ buổi nào.
                edit({ skips: '', steps: stepsText(withTyped().map((s) => ({ ...s, done: '' }))) });
                setStep('');
              }}
            />
          )}
          <TextButton
            danger
            disabled={busy}
            onPress={() => (confirming ? run(onDelete) : setConfirming(true))}
            label={
              !confirming
                ? 'Xóa việc'
                : initial.repeat !== 'none'
                  ? 'Bấm lần nữa để xóa việc này ở mọi ngày'
                  : 'Bấm lần nữa để xóa'
            }
          />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56, gap: 12 },
  repeat: { paddingVertical: 12, gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  week: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 50 },
  found: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingBottom: 6 },
  note: { paddingVertical: 14 },
});
