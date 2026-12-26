import { useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { formatDate, toDateString } from '../finance/model';
import { Press } from '../motion';
import { DateField } from '../schedule/date-field';
import { useColors } from '../theme';
import { Button, Card, Divider, ErrorText, Icon, IconButton, SectionTitle, Segmented, TextButton } from '../ui';
import { useAccount } from './AccountContext';
import { sendPasswordEmail, type Profile, type Session } from './firebase';

const BLANK: Profile = { name: '', phone: '', birthday: '' };
const MIN_PASSWORD = 8;

const timeText = (iso: string) => {
  const d = new Date(iso);
  return `${[d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':')} ngày ${formatDate(toDateString(d))}`;
};

function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  const c = useColors();
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.tint }]}>
      {name ? (
        <Text style={{ fontSize: size > 60 ? 30 : 18, fontWeight: '700', color: c.accent }}>{[...name][0].toUpperCase()}</Text>
      ) : (
        <Icon name="account" color={c.accent} size={size * 0.6} />
      )}
    </View>
  );
}

/** Dòng đầu tab Tài khoản: ai đang đăng nhập, dữ liệu đã lưu chưa. */
export function ProfileRow({ onPress }: { onPress: () => void }) {
  const c = useColors();
  const { session, profile, error, choice, savedAt } = useAccount();
  const problem = choice ? 'Cần chọn bản dữ liệu' : session && error;
  const note = problem || (session ? (savedAt ? `Đã lưu ${timeText(savedAt)}` : session.email) : 'Để dữ liệu không mất khi đổi máy');
  return (
    <Card>
      <Press accessibilityRole="button" onPress={onPress} style={styles.row}>
        <Avatar name={session ? profile?.name || session.email : ''} />
        <View style={styles.flex}>
          <Text numberOfLines={1} style={[styles.strong, { color: c.text }]}>
            {session ? profile?.name || session.email : 'Đăng nhập'}
          </Text>
          <Text numberOfLines={2} style={{ fontSize: 14, color: problem ? c.danger : c.muted }}>{note}</Text>
        </View>
        <Icon name="chevron-right" color={c.muted} />
      </Press>
    </Card>
  );
}

export function ProfilePage() {
  const { session } = useAccount();
  return session ? <SignedIn key={session.uid} session={session} /> : <SignIn />;
}

function Field({ label, right, ...input }: TextInputProps & { label: string; right?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <Text style={{ fontSize: 16, color: c.muted }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.muted}
        style={[styles.flex, styles.input, { color: c.text }]}
        {...input}
      />
      {right}
    </View>
  );
}

function SignIn() {
  const c = useColors();
  const { signIn, openGoogle, busy: entering, error: lastError } = useAccount();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  const submit = () =>
    run(async () => {
      if (mode === 'up' && !name.trim()) throw new Error('Hãy nhập tên của bạn.');
      if (mode === 'up' && password.length < MIN_PASSWORD) throw new Error(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`);
      await signIn(email.trim(), password, mode === 'up' ? name.trim() : undefined);
    });
  const forgot = () =>
    run(async () => {
      await sendPasswordEmail(email.trim());
      setMessage(`Nếu ${email.trim()} đã có tài khoản, email đặt lại mật khẩu sẽ tới trong vài phút. Không thấy thì xem mục Thư rác.`);
    });

  return (
    <View style={styles.page}>
      <Segmented options={[{ value: 'in', label: 'Đăng nhập' }, { value: 'up', label: 'Tạo tài khoản' }]} value={mode} onChange={setMode} />
      <Card>
        {mode === 'up' && (
          <>
            <Field label="Tên" value={name} onChangeText={setName} maxLength={40} textContentType="name" />
            <Divider />
          </>
        )}
        <Field
          label="Email" value={email} onChangeText={setEmail} placeholder="ten@gmail.com" keyboardType="email-address"
          autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username"
        />
        <Divider />
        <Field
          label="Mật khẩu" value={password} onChangeText={setPassword} secureTextEntry={!shown} autoCapitalize="none"
          autoCorrect={false} textContentType={mode === 'up' ? 'newPassword' : 'password'} onSubmitEditing={submit}
          right={<IconButton icon={shown ? 'eye-off' : 'eye'} label={shown ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onPress={() => setShown(!shown)} />}
        />
      </Card>
      <ErrorText>{error ?? (message ? null : lastError)}</ErrorText>
      {message && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.text }}>{message}</Text>}
      <Button label={mode === 'up' ? 'Tạo tài khoản' : 'Đăng nhập'} disabled={busy || entering} onPress={submit} />
      {Platform.OS === 'ios' && (
        <Button soft icon="google" label="Đăng nhập bằng Google" disabled={busy || entering} onPress={() => run(openGoogle)} />
      )}
      {mode === 'in' && (
        <View style={styles.center}>
          <TextButton label="Quên mật khẩu" disabled={busy} onPress={forgot} />
        </View>
      )}
    </View>
  );
}

function SignedIn({ session }: { session: Session }) {
  const c = useColors();
  const account = useAccount();
  const { profile, choice, busy } = account;
  const saved = profile ?? BLANK;
  const [draft, setDraft] = useState<Partial<Profile>>({});
  const info = { ...saved, ...draft };
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const edit = (change: Partial<Profile>) => {
    setDraft({ ...draft, ...change });
    setError(null);
    setMessage(null);
  };
  const changed = (Object.keys(BLANK) as (keyof Profile)[]).some((k) => info[k] !== saved[k]);

  const save = async () => {
    const next = { ...info, name: info.name.trim().normalize('NFC'), phone: info.phone.trim() };
    if (!next.name) return setError('Hãy nhập tên của bạn.');
    if (next.phone && !/^\+?[\d .]{8,16}$/.test(next.phone)) return setError('Số điện thoại không hợp lệ.');
    try {
      await account.saveProfile(next);
      setDraft({});
      setMessage('Đã lưu thông tin.');
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const changePassword = () =>
    sendPasswordEmail(session.email)
      .then(() => setMessage(`Đã gửi email đổi mật khẩu tới ${session.email}.`))
      .catch((e: Error) => setError(e.message));

  return (
    <View style={styles.page}>
      <View style={[styles.center, { gap: 6 }]}>
        <Avatar name={saved.name || session.email} size={84} />
        {!!saved.name && <Text style={{ fontSize: 18, fontWeight: '700', color: c.text }}>{saved.name}</Text>}
        <Text style={{ fontSize: 14, color: c.muted }}>{session.email}</Text>
      </View>
      {choice ? (
        <Card>
          <View style={styles.choice}>
            <Text style={[styles.strong, { color: c.text }]}>Máy và tài khoản đang có dữ liệu khác nhau. Giữ bản nào?</Text>
            <Text style={{ fontSize: 14, color: c.text }}>Trên máy: {choice.local}.</Text>
            <Text style={{ fontSize: 14, color: c.text }}>Trên tài khoản: {choice.remote}, lưu lúc {timeText(choice.savedAt)}.</Text>
            <Text style={{ fontSize: 14, color: c.danger }}>Bản không giữ sẽ bị thay và không lấy lại được.</Text>
            <View style={styles.actions}>
              <TextButton label="Giữ bản trên máy" disabled={busy} onPress={() => account.sync('push')} />
              <TextButton label="Giữ bản trên tài khoản" disabled={busy} onPress={() => account.sync('pull')} />
            </View>
          </View>
        </Card>
      ) : (
        <Card>
          <View style={styles.row}>
            <Text accessibilityLiveRegion="polite" style={[styles.flex, { fontSize: 14, color: account.error ? c.danger : c.text }]}>
              {busy ? 'Đang lưu…' : (account.error ?? (account.savedAt ? `Đã lưu ${timeText(account.savedAt)}` : 'Chưa lưu lần nào'))}
            </Text>
            <TextButton label="Lưu ngay" disabled={busy} onPress={() => account.sync()} />
          </View>
        </Card>
      )}
      <SectionTitle title="Thông tin cá nhân" />
      <Card>
        <Field label="Tên" value={info.name} onChangeText={(name) => edit({ name })} maxLength={40} />
        <Divider />
        <Field label="Số điện thoại" value={info.phone} onChangeText={(phone) => edit({ phone })} keyboardType="phone-pad" maxLength={16} placeholder="Chưa có" />
        <Divider />
        <View style={styles.row}>
          <Text style={[styles.flex, { fontSize: 16, color: c.muted }]}>Ngày sinh</Text>
          {info.birthday ? (
            <DateField mode="date" day={info.birthday} time="00:00" onDay={(birthday) => edit({ birthday })} onTime={() => {}} max={new Date()} />
          ) : (
            <TextButton label="Thêm" onPress={() => edit({ birthday: '2000-01-01' })} />
          )}
        </View>
      </Card>
      <ErrorText>{error}</ErrorText>
      {message && <Text accessibilityLiveRegion="polite" style={{ fontSize: 14, color: c.text }}>{message}</Text>}
      {changed && <Button label="Lưu thông tin" onPress={save} />}
      <View style={styles.actions}>
        <TextButton label="Đổi mật khẩu" onPress={changePassword} />
        <TextButton danger label="Đăng xuất" onPress={account.signOut} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  page: { gap: 12 },
  center: { alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 4 },
  strong: { fontSize: 16, fontWeight: '600' },
  input: { fontSize: 16, minHeight: 48, textAlign: 'right' },
  choice: { paddingVertical: 14, gap: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 16 },
});
