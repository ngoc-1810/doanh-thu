import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { requestNotificationPermission } from '../notifications';
import { DateField } from '../schedule/date-field';
import { addDays } from '../schedule/model';
import { Press, tap } from '../motion';
import { useColors } from '../theme';
import {
  Badge, Button, Card, Divider, ErrorText, OptionRow, Row, SectionTitle, Segmented, Sheet, TextButton, Toggle, type IconName,
} from '../ui';
import { budgetNotice } from './budget';
import { calculate, type Operator, type Pending } from './calculator';
import { lookOf } from './category-look';
import { CategoryEditor } from './CategoryEditor';
import { useFinance } from './FinanceContext';
import {
  addDebt, addRecurring, allWallets, addTransaction, addTransfer, CASH, DEBT_NAME, deleteEntries, entriesOf, formatVnd, inTree, moneyIn, shortVnd, newId, parseVnd, removeEntry, saveEvent, toDateString, walletsOf, type FinanceData,
  type DebtType, type Entry, type Every, type PersonDebt, type Transaction, type TransactionKind, type WalletId,
} from './model';
import { ForeignMoney, type Foreign } from './ForeignMoney';
import { MoneyInput } from './MoneyInput';
import { addPhotos, type Added } from './photo';
import { PhotoRow } from './PhotoRow';
import { PlaceRow } from './PlaceRow';
import { ReceiptsSheet } from './ReceiptsSheet';
import { frequent, isReceipt, readQuick } from './quick';

export type EntryKind = TransactionKind | 'transfer' | 'debt';

const KINDS = [
  { value: 'expense', label: 'Chi' },
  { value: 'income', label: 'Thu' },
  { value: 'transfer', label: 'Chuyển' },
  { value: 'debt', label: 'Vay nợ' },
] as const;
const REPEATS = [
  { value: 'none', label: 'Không' },
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'year', label: 'Năm' },
] as const;
const DEBT_TYPES = (Object.keys(DEBT_NAME) as DebtType[]).map((value) => ({ value, label: DEBT_NAME[value] }));

/** Ghi khoản mới, hoặc sửa, chép, xoá khoản đã ghi khi có `entry`. `settle`: điền sẵn để trả hết nợ với một người. `payCard`: điền sẵn để chuyển tiền trả nợ thẻ tín dụng. `prefill`: điền sẵn một phần khoản chi. */
export function EntrySheet(props: {
  data: FinanceData; initialKind?: EntryKind; entry?: Entry; settle?: PersonDebt; payCard?: { id: WalletId; owed: number };
  prefill?: Partial<Pick<Transaction, 'amount' | 'note' | 'date' | 'categoryId' | 'eventId' | 'wallet' | 'unreported'>>; onSaved?: () => void; onClose: () => void;
}) {
  const { data, entry: source, settle, payCard, prefill } = props;
  const [copied, setCopied] = useState(false); // đang chép: giữ nội dung nhưng lưu thành khoản mới
  const entry = copied ? undefined : source;
  const transfer = source && 'from' in source ? source : undefined;
  const debt = source && 'person' in source ? source : undefined;
  const transaction = source && 'kind' in source ? source : undefined;
  const c = useColors();
  const { update } = useFinance();
  const [today] = useState(() => new Date());
  const [kind, setKind] = useState<EntryKind>(
    transfer || payCard ? 'transfer' : debt || settle ? 'debt' : (transaction?.kind ?? props.initialKind ?? (prefill ? 'expense' : (data.defaultKind ?? 'expense'))),
  );
  const [typed, setTyped] = useState(source?.amount ?? prefill?.amount ?? payCard?.owed ?? Math.abs(settle?.owed ?? 0));
  const [pending, setPending] = useState<Pending>(null);
  const amount = calculate(pending, typed);
  const [wallet, setWallet] = useState<WalletId>(transfer?.from ?? transaction?.wallet ?? debt?.wallet ?? prefill?.wallet ?? CASH);
  const [toWallet, setToWallet] = useState<WalletId | null>(transfer?.to ?? payCard?.id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(transaction?.categoryId ?? prefill?.categoryId ?? null);
  const [debtType, setDebtType] = useState<DebtType>(
    debt?.type ?? (settle ? (settle.owed > 0 ? 'collect' : 'repay') : 'lend'),
  );
  const [person, setPerson] = useState(debt?.person ?? settle?.person ?? '');
  const [due, setDue] = useState(debt?.due);
  const [every, setEvery] = useState<Every | 'none'>('none');
  const [bill, setBill] = useState(false); // khoản lặp là hoá đơn, tới hạn thì hỏi số tiền
  const [typedNote, setNote] = useState(source?.note ?? prefill?.note ?? '');
  const [date, setDate] = useState(() => source?.date ?? prefill?.date ?? toDateString(today));
  const [eventId, setEventId] = useState(
    source ? transaction?.eventId : (prefill?.eventId ?? data.events?.find((e) => e.id === data.travelId && !e.ended)?.id),
  );
  const [unreported, setUnreported] = useState(!!(transaction ?? prefill)?.unreported);
  const [photos, setPhotos] = useState(() => (transaction?.photo ? [transaction.photo, ...(transaction.photoMore ?? [])] : []));
  const [reading, setReading] = useState(false); // đang đọc ảnh
  const [scanned, setScanned] = useState<{ texts: Record<string, string>; amount: number }>({ texts: {}, amount: 0 }); // chữ của từng ảnh, và số tiền đọc được
  const [picked, setPicked] = useState<Added[] | null>(null); // vừa chọn nhiều ảnh, chưa biết là mấy hoá đơn
  const [separate, setSeparate] = useState(false); // mỗi ảnh một hoá đơn
  const [place, setPlace] = useState(transaction?.place ?? '');
  const [people, setPeople] = useState(transaction?.people ?? '');
  const [fee, setFee] = useState(0); // phí chuyển tiền, ghi thành một khoản chi riêng
  // Phần tách sang mục khác, ví dụ hoá đơn siêu thị có cả đồ ăn và đồ dùng.
  const [part, setPart] = useState<{ amount: number; categoryId: string | null } | null>(null);
  const [foreign, setForeign] = useState<Foreign | 'open' | null>(null); // đang nhập bằng ngoại tệ
  const [quick, setQuick] = useState('');
  const [round, setRound] = useState(0); // số khoản đã ghi liền trong lần mở này
  const [message, setMessage] = useState<string | null>(null);
  const [newEvent, setNewEvent] = useState('');
  const [open, setOpen] = useState<'from' | 'to' | 'event' | 'repeat' | null>(null);
  const [addingCategory, setAddingCategory] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canDue = kind === 'debt' && (debtType === 'lend' || debtType === 'borrow');

  // Lỗi nhập liệu từ model hiện ngay trên form.
  const save = (done: () => void) => {
    // Lưu lúc này thì mất ảnh, hoặc ảnh rơi sang khoản ghi tiếp theo.
    if (reading) return setError('Đang đọc ảnh. Hãy đợi một chút rồi lưu.');
    if (picked && spending) return setError(`Hãy chọn ${picked.length} ảnh vừa thêm là các hoá đơn riêng hay một hoá đơn dài.`);
    // Số tiền sửa tay sau khi đổi thì không còn khớp ngoại tệ, nên thôi ghi.
    const paid = foreign && foreign !== 'open' && foreign.vnd > 0 && foreign.vnd === amount ? foreign : null;
    const note = paid ? `${paid.text} ${paid.code}${typedNote.trim() && `, ${typedNote.trim()}`}`.slice(0, 100) : typedNote;
    try {
      update((d) => {
        // Sửa là thay khoản cũ bằng khoản mới cùng id, nên đổi được cả loại thu, chi, chuyển tiền.
        const rest = entry ? removeEntry(d, entry.id) : d;
        // Mở sổ khác hay tải dữ liệu mới trong lúc form còn mở thì khoản cũ không ở đây nữa, lưu sẽ thành ghi trùng.
        if (entry && entriesOf(rest).length === entriesOf(d).length) throw new Error('Khoản này không còn trong sổ đang mở.');
        if (kind === 'transfer') {
          const charged = fee > 0 ? addTransaction(rest, { kind: 'expense', amount: fee, wallet, categoryId: 'khac', note: 'Phí chuyển tiền', date }) : rest;
          return addTransfer(charged, { from: wallet, to: toWallet ?? '', amount, note, date }, entry?.id);
        }
        if (kind === 'debt') {
          return addDebt(
            rest, { type: debtType, person, amount, wallet, note, date, due: canDue ? due : undefined }, entry?.id,
          );
        }
        const input = { kind, amount, wallet, categoryId, note, date, eventId, unreported: unreported || undefined, photo: photos[0], photoMore: photos.length > 1 ? photos.slice(1) : undefined, place: place.trim() || undefined, people: people.trim() || undefined };
        if ((part?.amount || part?.categoryId) && every === 'none') {
          if (!part.amount) throw new Error('Hãy nhập số tiền tách.');
          if (part.amount >= amount) throw new Error('Phần tách phải nhỏ hơn số tiền của cả khoản.');
          if (!part.categoryId || part.categoryId === categoryId) throw new Error('Hãy chọn mục khác cho phần tách.');
          return addTransaction(addTransaction(rest, { ...input, ...part }), { ...input, amount: amount - part.amount }, entry?.id);
        }
        return every === 'none'
          ? addTransaction(rest, input, entry?.id)
          : addRecurring(rest, input, every, toDateString(new Date()), bill);
      });
      if (paid) update((d) => ({ ...d, rates: { ...d.rates, [paid.code]: paid.rate } }));
      // Hỏi quyền xong app hoạt động lại, SummaryReminders sẽ tự đặt lời nhắc.
      if (canDue && due) requestNotificationPermission().catch(console.error);
      tap();
      props.onSaved?.();
      done();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const clearPhotos = () => {
    setPhotos([]);
    setPicked(null);
    setScanned({ texts: {}, amount: 0 });
  };

  // Giữ ví, ngày và sự kiện, vì các khoản ghi liền nhau thường chung những phần này.
  const next = () => {
    setTyped(0);
    setPending(null);
    setCategoryId(null);
    setNote('');
    setQuick('');
    setEvery('none');
    setBill(false);
    setUnreported(false);
    setPart(null);
    clearPhotos();
    setPlace('');
    setPeople('');
    setForeign(null);
    setError(null);
    setRound(round + 1);
    setMessage('Đã lưu. Ghi khoản tiếp theo.');
  };

  const walletRow = (
    side: 'from' | 'to', label: string, value: WalletId | null, pick: (id: WalletId) => void,
  ) => {
    const wallets = walletsOf(data).filter((w) => side === 'from' || w.id !== wallet);
    const chosen = allWallets(data).find((w) => w.id === value);
    return (
      <>
        <Row
          label={label}
          icon={walletIcon(chosen?.id ?? '')}
          color="#A65A00"
          value={chosen?.name ?? 'Chọn ví'}
          expanded={open === side}
          onPress={() => setOpen(open === side ? null : side)}
        />
        {open === side && (
          <View accessibilityRole="radiogroup" style={styles.wallets}>
            {wallets.map((w) => (
              <OptionRow
                key={w.id}
                label={w.name}
                icon={walletIcon(w.id)}
                color={c.accent}
                selected={w.id === value}
                onPress={() => {
                  pick(w.id);
                  setOpen(null);
                }}
              />
            ))}
          </View>
        )}
      </>
    );
  };

  // Mục thu và mục chi khác nhau, nên đổi loại thì chọn lại mục.
  const changeKind = (next: EntryKind) => {
    setKind(next);
    setAddingCategory(false);
    if (next !== kind) {
      setCategoryId(null);
      setPart(null);
    }
  };

  const fill = (text: string) => {
    const read = readQuick(data, text, toDateString(today));
    setQuick(text);
    setMessage(
      !isReceipt(text)
        ? null
        : read.amount ? 'Đã đọc hóa đơn. Hãy xem lại trước khi lưu.' : 'Chưa đọc được tổng tiền. Hãy tự nhập số tiền.',
    );
    setPending(null);
    setError(null);
    // Đã có hoá đơn mà gõ thêm "trà sữa" hay "50k" thì chỉ đổi phần vừa gõ, giữ các phần đọc từ ảnh.
    const keep = photos.length > 0 && !isReceipt(text);
    if (read.amount || !keep) setTyped(read.amount);
    if (read.kind) setKind(read.kind);
    if (read.categoryId || !keep) setCategoryId(read.categoryId);
    if (read.note || !keep) setNote(read.note.slice(0, 100));
    if (read.date !== toDateString(today) || !keep) setDate(read.date);
    setAddingCategory(false);
  };

  const attach = async (from: 'camera' | 'library') => {
    setError(null);
    setReading(true);
    try {
      const added = await addPhotos(from);
      latest.current(added);
    } catch (e) {
      setError((e as Error).message);
    }
    setReading(false);
  };
  /** Gắn ảnh vào khoản này. Nhiều ảnh là các phần của một hoá đơn dài, đọc chung thành một. */
  const join = (added: Added[]) => {
    const texts = { ...scanned.texts, ...Object.fromEntries(added.map((x) => [x.id, x.text])) };
    const all = [...photos, ...added.map((x) => x.id)];
    setPicked(null);
    setPhotos(all);
    const text = all.map((id) => texts[id]).filter(Boolean).join('\n'); // ảnh đã bỏ thì không đọc nữa
    const read = isReceipt(text) && readQuick(data, text, toDateString(today));
    // Đang sửa, đã gõ số tiền hoặc không đọc được thì chỉ đính ảnh, không đổi phần đã nhập.
    const typedByHand = amount > 0 && amount !== scanned.amount;
    setScanned({ texts, amount: read && !typedByHand ? read.amount : scanned.amount });
    if (source || typedByHand || !read || !read.amount) return setMessage(source ? null : 'Đã đính ảnh.');
    fill(text);
    setQuick('');
    // Mục và ghi chú đã chọn trước đó thì giữ.
    if (kind === 'expense' && categoryId) setCategoryId(categoryId);
    if (typedNote) setNote(typedNote);
  };
  const receive = (added: Added[]) => {
    const all = [...(picked ?? []), ...added];
    if (!source && !photos.length && all.length > 1) setPicked(all);
    else if (added.length) join(added);
  };
  // Đọc ảnh mất vài giây, trong lúc đó người dùng có thể đã nhập thêm, nên phải xét theo form lúc đọc xong.
  const latest = useRef(receive);
  useEffect(() => {
    latest.current = receive;
  });
  const photoRow = (
    <PhotoRow photos={photos} busy={reading} onAdd={(from) => void attach(from)} onRemove={(id) => setPhotos(photos.filter((x) => x !== id))} />
  );

  const [often] = useState(() => (source ? [] : frequent(data, toDateString(today))));
  const reuse = (t: Transaction) => {
    setKind(t.kind);
    setPending(null);
    setTyped(t.amount);
    setCategoryId(t.categoryId);
    setNote(t.note);
    if (walletsOf(data).some((w) => w.id === t.wallet)) setWallet(t.wallet);
    setAddingCategory(false);
    setMessage(null);
    setError(null);
  };

  const addEvent = () => {
    try {
      const id = newId();
      update((d) => saveEvent(d, { id, name: newEvent }));
      setEventId(id);
      setNewEvent('');
      setOpen(null);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const events = (data.events ?? []).filter((e) => !e.ended || e.id === eventId);
  const eventRow = (
    <>
      <Row
        label="Chuyến đi, sự kiện"
        icon="bag-suitcase"
        color="#B0306A"
        value={events.find((e) => e.id === eventId)?.name ?? 'Không'}
        expanded={open === 'event'}
        onPress={() => setOpen(open === 'event' ? null : 'event')}
      />
      {open === 'event' && (
        <View style={styles.wallets}>
          <View accessibilityRole="radiogroup">
            {[{ id: undefined, name: 'Không' }, ...events].map((e) => (
              <OptionRow
                key={e.id ?? 'none'}
                label={e.name}
                icon={e.id ? 'bag-suitcase' : 'close'}
                color={c.accent}
                selected={e.id === eventId}
                onPress={() => {
                  setEventId(e.id);
                  setOpen(null);
                }}
              />
            ))}
          </View>
          <View style={styles.row}>
            <TextInput
              style={[styles.flex, styles.text, styles.note, { color: c.text }]}
              accessibilityLabel="Tên chuyến đi hoặc sự kiện mới"
              placeholder="Thêm mới, ví dụ Đà Lạt"
              placeholderTextColor={c.muted}
              value={newEvent}
              onChangeText={setNewEvent}
              maxLength={30}
            />
            <TextButton label="Thêm" onPress={addEvent} disabled={!newEvent.trim()} />
          </View>
        </View>
      )}
    </>
  );

  const operate = (operator: Operator | null) => {
    setPending(operator && { left: amount, operator });
    setTyped(operator ? 0 : amount);
  };
  const calcRight = pending?.operator === '×' ? typed : formatVnd(typed); // nhân với số lần, không phải số tiền
  const key = (text: string, label: string, onPress: () => void) => (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.key, { backgroundColor: c.field }]}
    >
      <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>{text}</Text>
    </Press>
  );

  const spending = kind === 'expense' || kind === 'income';
  const amountColor = { expense: c.danger, income: c.income, transfer: c.text, debt: c.text }[kind];
  const notice =
    kind === 'expense' && !unreported && budgetNotice(entry ? removeEntry(data, entry.id) : data, categoryId, amount - (part?.amount ?? 0), date);
  const walletLabel =
    kind === 'transfer'
      ? 'Từ ví'
      : kind === 'income' || (kind === 'debt' && moneyIn(debtType)) ? 'Nhận vào' : 'Trả bằng';

  return (
    <Sheet title={entry ? 'Sửa khoản' : 'Ghi khoản mới'} onClose={props.onClose} onSave={() => save(props.onClose)} round={round}>
      {separate && picked && (
        <ReceiptsSheet
          data={data} receipts={picked} wallet={wallet} eventId={eventId}
          onClose={() => setSeparate(false)}
          onSaved={() => {
            props.onSaved?.();
            props.onClose();
          }}
        />
      )}
      <Segmented options={KINDS} value={kind} onChange={changeKind} />
      {kind === 'debt' && <Segmented options={DEBT_TYPES} value={debtType} onChange={setDebtType} />}
      <ErrorText>{error}</ErrorText>
      {spending && !source && (
        <Card>
          <View style={styles.row}>
            <Badge icon="lightning-bolt" color="#6A4BB0" size={36} />
            <TextInput
              style={[styles.flex, styles.text, styles.note, { color: c.text }]}
              accessibilityLabel="Ghi nhanh bằng một câu"
              placeholder="Ghi nhanh: cà phê 35k hôm qua"
              placeholderTextColor={c.muted}
              value={quick}
              onChangeText={fill}
              onSubmitEditing={() => save(props.onClose)}
              returnKeyType="done"
              multiline // giữ các dòng của hóa đơn khi dán
              blurOnSubmit
            />
          </View>
          <Divider />
          {photoRow}
          {picked && (
            <View style={styles.often}>
              <Text style={{ width: '100%', fontSize: 14, color: c.text }}>Bạn vừa chọn {picked.length} ảnh. Đây là:</Text>
              <Button soft label={`${picked.length} hoá đơn riêng`} onPress={() => setSeparate(true)} />
              <Button soft label="Một hoá đơn dài" onPress={() => join(picked)} />
            </View>
          )}
          {message && (
            <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: c.text }]}>
              {message}
            </Text>
          )}
          {often.length > 0 && !quick && (
            <View style={styles.often}>
              {often.map((t) => {
                const name = t.note || data.categories.find((x) => x.id === t.categoryId)!.name;
                return (
                  <Press
                    key={t.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Hay ghi: ${name}, ${formatVnd(t.amount)}`}
                    onPress={() => reuse(t)}
                    style={[styles.chip, { backgroundColor: c.tint }]}
                  >
                    <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '600', color: c.accent }}>
                      {name} {shortVnd(t.amount)}
                    </Text>
                  </Press>
                );
              })}
            </View>
          )}
        </Card>
      )}
      <Card>
        <Text style={[styles.label, { color: c.muted }]}>Số tiền</Text>
        <View style={styles.amountRow}>
          <MoneyInput
            label="Số tiền"
            style={[styles.amount, styles.flex, { color: amountColor }]}
            value={typed}
            onChange={(value) => {
              setTyped(value);
              setError(null);
            }}
            autoFocus={!source && !settle}
          />
          <Text style={[styles.amount, { color: amountColor }]}>đ</Text>
        </View>
        {pending && (
          <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: c.text }]}>
            {formatVnd(pending.left)} {pending.operator} {typed > 0 && `${calcRight} = ${formatVnd(amount)}`}
          </Text>
        )}
        <View style={styles.keys}>
          {key('000', 'Thêm ba số 0', () => setTyped(parseVnd(`${typed}000`)))}
          {key('+', 'Cộng', () => operate('+'))}
          {key('−', 'Trừ', () => operate('−'))}
          {key('×', 'Nhân', () => operate('×'))}
          {key('=', 'Tính', () => operate(null))}
          {key('$', 'Nhập bằng ngoại tệ', () => setForeign(foreign ? null : 'open'))}
        </View>
        {foreign && (
          <ForeignMoney
            rates={data.rates}
            onChange={(money) => {
              setForeign(money);
              setPending(null);
              setTyped(money.vnd);
              setError(null);
            }}
          />
        )}
        {notice && (
          <Text accessibilityLiveRegion="polite" style={[styles.notice, { color: notice.over ? c.danger : c.muted }]}>
            {notice.text}
          </Text>
        )}
      </Card>
      {spending && (
        <View>
          <SectionTitle
            title={kind === 'income' ? 'Mục thu' : 'Khoản nhỏ'}
            right={!addingCategory && <TextButton label="Thêm khoản" onPress={() => setAddingCategory(true)} />}
          />
          {addingCategory ? (
            <CategoryEditor
              income={kind === 'income'}
              onCancel={() => setAddingCategory(false)}
              onSaved={(id) => {
                setCategoryId(id);
                setAddingCategory(false);
              }}
            />
          ) : (
            <View accessibilityRole="radiogroup" style={styles.grid}>
              {inTree(data.categories)
                .filter((x) => !!x.income === (kind === 'income') && (!x.deleted || x.id === categoryId))
                .map((category) => {
                  const selected = category.id === categoryId;
                  return (
                    <Press
                      key={category.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => {
                        setCategoryId(category.id);
                        setError(null);
                      }}
                      style={[styles.tile, { backgroundColor: c.card, borderColor: selected ? c.accent : c.card, boxShadow: c.shadow }]}
                    >
                      <Badge {...lookOf(category)} size={36} />
                      <Text
                        numberOfLines={2}
                        style={[styles.tileText, { color: c.text, fontWeight: selected ? '700' : '500' }]}
                      >
                        {category.name}
                      </Text>
                    </Press>
                  );
                })}
            </View>
          )}
        </View>
      )}
      <Card>
        {spending && source && (
          <>
            {photoRow}
            <Divider />
          </>
        )}
        {walletRow('from', walletLabel, wallet, (id) => {
          setWallet(id);
          if (id === toWallet) setToWallet(null);
        })}
        <Divider />
        {kind === 'transfer' && (
          <>
            {walletRow('to', 'Đến ví', toWallet, setToWallet)}
            <Divider />
            {!entry && (
              <>
                <View style={styles.row}>
                  <Badge icon="cash-minus" color="#A8442A" size={36} />
                  <Text style={[styles.flex, styles.text, { color: c.text }]}>Phí chuyển</Text>
                  <MoneyInput label="Phí chuyển" style={[styles.small, { color: c.text }]} value={fee} onChange={setFee} />
                  <Text style={[styles.text, { color: c.text }]}>đ</Text>
                </View>
                <Divider />
              </>
            )}
          </>
        )}
        {kind === 'debt' && (
          <>
            <View style={styles.row}>
              <Badge icon="account" color="#6A4BB0" size={36} />
              <TextInput
                style={[styles.flex, styles.text, styles.note, { color: c.text }]}
                accessibilityLabel="Tên người"
                placeholder="Tên người, ví dụ Nam"
                placeholderTextColor={c.muted}
                value={person}
                onChangeText={setPerson}
                maxLength={30}
              />
            </View>
            <Divider />
          </>
        )}
        <View style={styles.row}>
          <Badge icon="calendar-month" color="#1B6CB0" size={36} />
          <Text style={[styles.flex, styles.text, { color: c.text }]}>Ngày</Text>
          <DateField mode="date" day={date} time="00:00" onDay={setDate} onTime={() => {}} max={today} />
        </View>
        <Divider />
        {canDue && (
          <>
            <View style={styles.row}>
              <Badge icon="bell" color="#1E7A3C" size={36} />
              <Text style={[styles.flex, styles.text, { color: c.text }]}>Hẹn trả</Text>
              {due && <DateField mode="date" day={due} time="00:00" onDay={setDue} onTime={() => {}} />}
              <Toggle
                accessibilityLabel="Hẹn ngày trả"
                value={!!due}
                onValueChange={(on) => setDue(on ? addDays(date, 30) : undefined)}
              />
            </View>
            <Divider />
          </>
        )}
        <View style={styles.row}>
          <Badge icon="pencil" color="#4F6470" size={36} />
          <TextInput
            style={[styles.flex, styles.text, styles.note, { color: c.text }]}
            accessibilityLabel="Ghi chú"
            placeholder="Ghi chú (không bắt buộc)"
            placeholderTextColor={c.muted}
            value={typedNote}
            onChangeText={setNote}
            maxLength={100}
          />
        </View>
        {spending && (
          <>
            <Divider />
            <PlaceRow key={round} place={place} onPlace={setPlace} people={people} onPeople={setPeople} />
            <Divider />
            {eventRow}
            {every === 'none' && (
              <>
                <Divider />
                <Row
                  label="Tách một phần sang mục khác"
                  icon="call-split"
                  color="#6A4BB0"
                  expanded={!!part}
                  onPress={() => setPart(part ? null : { amount: 0, categoryId: null })}
                />
              </>
            )}
            {every === 'none' && part && (
              <View style={styles.wallets}>
                <View style={styles.row}>
                  <Text style={[styles.flex, styles.text, { color: c.text }]}>Số tiền tách</Text>
                  <MoneyInput
                    label="Số tiền tách" style={[styles.small, { color: c.text }]} value={part.amount}
                    onChange={(value) => setPart({ ...part, amount: value })}
                  />
                  <Text style={[styles.text, { color: c.text }]}>đ</Text>
                </View>
                <View accessibilityRole="radiogroup">
                  {data.categories
                    .filter((x) => !x.deleted && !!x.income === (kind === 'income') && x.id !== categoryId)
                    .filter((x) => !part.categoryId || part.categoryId === categoryId || x.id === part.categoryId)
                    .map((x) => (
                      <OptionRow
                        key={x.id} label={x.name} {...lookOf(x)} selected={x.id === part.categoryId}
                        onPress={() => setPart({ ...part, categoryId: part.categoryId === x.id ? null : x.id })}
                      />
                    ))}
                </View>
              </View>
            )}
            <Divider />
            <View style={styles.row}>
              <Badge icon="chart-donut" color="#4F6470" size={36} />
              <Text style={[styles.flex, styles.text, { color: c.text }]}>Không tính vào báo cáo</Text>
              <Toggle
                accessibilityLabel="Không tính vào báo cáo"
                value={unreported}
                onValueChange={setUnreported}
              />
            </View>
          </>
        )}
        {!entry && spending && (
          <>
            <Divider />
            <Row
              label="Lặp lại"
              icon="calendar-sync"
              color="#1E7A3C"
              value={REPEATS.find((r) => r.value === every)!.label}
              expanded={open === 'repeat'}
              onPress={() => setOpen(open === 'repeat' ? null : 'repeat')}
            />
            {open === 'repeat' && (
              <View style={styles.repeats}>
                <Segmented options={REPEATS} value={every} onChange={setEvery} />
                {every !== 'none' && (
                  <View style={styles.row}>
                    <Text style={[styles.flex, styles.text, { color: c.text }]}>Số tiền mỗi lần mỗi khác</Text>
                    <Toggle
                      accessibilityLabel="Số tiền mỗi lần mỗi khác" value={bill} onValueChange={setBill}
                    />
                  </View>
                )}
                <Text style={{ fontSize: 14, color: c.muted }}>
                  {bill && every !== 'none' ? 'Tới ngày này app nhắc để bạn nhập số tiền thật.' : 'App tự ghi lại vào đúng ngày này.'}
                </Text>
              </View>
            )}
          </>
        )}
      </Card>
      {spending && !source && <Button soft icon="plus" label="Lưu và ghi tiếp" onPress={() => save(next)} />}
      {entry && (
        <View style={styles.remove}>
          {confirming ? (
            <>
              <Text style={[styles.text, { color: c.text }]}>Xoá khoản này?</Text>
              <TextButton
                danger
                label="Xoá"
                onPress={() => {
                  update((d) => deleteEntries(d, new Set([entry.id])));
                  props.onClose();
                }}
              />
              <TextButton label="Giữ lại" onPress={() => setConfirming(false)} />
            </>
          ) : (
            <>
              <TextButton
                label="Chép thành khoản mới"
                onPress={() => {
                  setCopied(true);
                  setDate(toDateString(new Date()));
                  setDue(undefined);
                  clearPhotos();
                }}
              />
              <TextButton danger label="Xoá khoản này" onPress={() => setConfirming(true)} />
            </>
          )}
        </View>
      )}
    </Sheet>
  );
}

export const walletIcon = (id: WalletId): IconName => (id === CASH ? 'cash' : 'bank');

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  text: { fontSize: 16 },
  label: { fontSize: 14, marginTop: 8 },
  notice: { fontSize: 14, paddingBottom: 12 },
  often: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 },
  chip: { minHeight: 44, maxWidth: '100%', borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
  keys: { flexDirection: 'row', gap: 6, paddingBottom: 12 },
  key: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  amount: { fontSize: 34, fontWeight: '700', minHeight: 52, lineHeight: 40, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  note: { minHeight: 44 },
  small: { fontSize: 16, minHeight: 44, width: 100, textAlign: 'right' },
  repeats: { paddingBottom: 12, gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    // Bốn ô một hàng trên mọi cỡ máy; maxWidth để hàng cuối thiếu ô không bị kéo giãn.
    flexBasis: '22%', flexGrow: 1, maxWidth: '23.5%', minHeight: 80, borderRadius: 16, borderWidth: 2, padding: 4, gap: 4,
    alignItems: 'center', justifyContent: 'center',
  },
  tileText: { fontSize: 12, textAlign: 'center' },
  remove: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 16 },
  wallets: { paddingLeft: 20, paddingBottom: 4 },
});
