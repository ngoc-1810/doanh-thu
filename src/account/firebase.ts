// Gọi thẳng Firebase qua mạng, không dùng thư viện, để đưa được qua nút Cập nhật.
import { FIREBASE } from './config';
import { split, type Remote } from './plan';

export type Session = { uid: string; email: string; refreshToken: string };
/** avatar: một biểu tượng, địa chỉ ảnh Google, hoặc trống thì hiện chữ đầu của tên. */
export type Profile = { name: string; phone: string; birthday: string; avatar: string };
export const BLANK_PROFILE: Profile = { name: '', phone: '', birthday: '', avatar: '' };

/** Lỗi đã có câu tiếng Việt. code là mã của Firebase, hoặc OFFLINE. */
export class FirebaseError extends Error {
  constructor(readonly code: string) {
    super(MESSAGES[code] ?? `Máy chủ báo lỗi ${code}. Hãy thử lại sau.`);
  }
}
const WRONG = 'Email hoặc mật khẩu chưa đúng.';
const EXPIRED = 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
const MESSAGES: Record<string, string> = {
  OFFLINE: 'Chưa kết nối được mạng.',
  EMAIL_EXISTS: 'Email này đã có tài khoản. Hãy đăng nhập.',
  EMAIL_NOT_FOUND: WRONG, INVALID_PASSWORD: WRONG, INVALID_LOGIN_CREDENTIALS: WRONG,
  INVALID_EMAIL: 'Email không hợp lệ.', MISSING_EMAIL: 'Hãy nhập email.', MISSING_PASSWORD: 'Hãy nhập mật khẩu.',
  WEAK_PASSWORD: 'Mật khẩu quá ngắn.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Bạn đã thử quá nhiều lần. Hãy đợi vài phút rồi thử lại.',
  USER_DISABLED: 'Tài khoản này đã bị khoá.',
  TOKEN_EXPIRED: EXPIRED, INVALID_REFRESH_TOKEN: EXPIRED, USER_NOT_FOUND: EXPIRED,
  SHEET_OFF: 'Google Sheets chưa được bật cho app này. Hãy bật Google Sheets API trong Google Cloud, đợi vài phút rồi thử lại.',
  SHEET_DENIED: 'Google chưa cho app tạo bảng tính. Hãy thử lại và tích vào ô cho phép.',
  GOOGLE: 'Google chưa cho đăng nhập. Hãy bấm lại nút Đăng nhập bằng Google.',
  NEED_PASSWORD: 'Email này đã có mật khẩu. Hãy đăng nhập bằng mật khẩu.',
  CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Để chắc là bạn, hãy đăng xuất, đăng nhập lại rồi xoá tài khoản ngay sau đó.',
  RESOURCE_EXHAUSTED: 'Hôm nay đã lưu quá nhiều lần. App sẽ tự lưu lại sau.',
};
/** Những lỗi phải đăng nhập lại mới hết. */
export const isExpired = (e: unknown) =>
  e instanceof FirebaseError && (e.message === EXPIRED || e.code === 'USER_DISABLED');
/** Máy khác vừa lưu trước, cần xem lại rồi mới lưu. */
export const isOutdated = (e: unknown) =>
  e instanceof FirebaseError && ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'].includes(e.code);

async function call(url: string, body?: unknown, headers: Record<string, string> = {}) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 30_000);
  let status: number;
  let json;
  try {
    const response = await fetch(url, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: stop.signal,
    });
    status = response.status;
    json = await response.json();
  } catch {
    throw new FirebaseError('OFFLINE');
  } finally {
    clearTimeout(timer);
  }
  if (status < 400) return json;
  if (url.includes('oauth2')) throw new FirebaseError('GOOGLE');
  const error = (Array.isArray(json) ? json[0] : json)?.error ?? {};
  if (url.includes('sheets') && status === 403) {
    throw new FirebaseError(JSON.stringify(error).includes('SERVICE_DISABLED') ? 'SHEET_OFF' : 'SHEET_DENIED');
  }
  // Firestore để mã ở status, phần đăng nhập để ở message, có khi kèm lời giải thích sau dấu hai chấm.
  const code = url.includes('firestore') ? error.status : String(error.message).split(' ')[0];
  throw new FirebaseError(code || `HTTP ${status}`);
}

let token: { uid: string; value: string; until: number } | null = null;
const keep = (uid: string, value: string, seconds: string) => {
  token = { uid, value, until: Date.now() + (Number(seconds) - 60) * 1000 };
};

const auth = (action: string, body: object) =>
  call(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${FIREBASE.apiKey}`, body, { 'X-Firebase-Locale': 'vi' });

export async function signIn(email: string, password: string, isNew: boolean): Promise<Session> {
  const r = await auth(isNew ? 'signUp' : 'signInWithPassword', { email, password, returnSecureToken: true });
  keep(r.localId, r.idToken, r.expiresIn);
  return { uid: r.localId, email: r.email, refreshToken: r.refreshToken };
}

/** Đổi mã Google đưa thành phiên đăng nhập. Gmail trùng với tài khoản đã có thì vào đúng tài khoản đó. */
export async function signInGoogle(exchange: object): Promise<{ session: Session; name: string; avatar: string }> {
  const google = await call('https://oauth2.googleapis.com/token', exchange);
  const r = await auth('signInWithIdp', {
    postBody: `id_token=${google.id_token}&providerId=google.com`, requestUri: 'http://localhost', returnSecureToken: true,
  });
  if (!r.idToken) throw new FirebaseError('NEED_PASSWORD'); // Firebase không tự gộp hai cách đăng nhập
  keep(r.localId, r.idToken, r.expiresIn);
  return {
    session: { uid: r.localId, email: r.email, refreshToken: r.refreshToken },
    name: r.displayName ?? '',
    avatar: (r.photoUrl ?? '').replace(/=s\d+-c$/, '=s256-c'), // Google đưa ảnh nhỏ, xin bản nét hơn
  };
}

/** Tạo một bảng tính mới trong Google Drive của người dùng. Trả về đường dẫn để mở. */
export async function createSheet(exchange: object, sheet: object): Promise<string> {
  const { access_token } = await call('https://oauth2.googleapis.com/token', exchange);
  const made = await call('https://sheets.googleapis.com/v4/spreadsheets', sheet, { Authorization: `Bearer ${access_token}` });
  return made.spreadsheetUrl;
}

export const sendPasswordEmail = (email: string) => auth('sendOobCode', { requestType: 'PASSWORD_RESET', email });

async function idToken({ uid, refreshToken }: Session): Promise<string> {
  if (token?.uid !== uid || token.until < Date.now()) {
    const r = await call(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, {
      grant_type: 'refresh_token', refresh_token: refreshToken,
    });
    keep(uid, r.id_token, r.expires_in);
  }
  return token!.value;
}

/** Email đã xác minh chưa. Tài khoản đã bị xoá thì báo phiên hết hạn. */
export async function isVerified(s: Session): Promise<boolean> {
  const { users } = await auth('lookup', { idToken: await idToken(s) });
  return users[0].emailVerified === true;
}

export const sendVerifyEmail = async (s: Session) =>
  auth('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: await idToken(s) });

const root = () => `projects/${FIREBASE.projectId}/databases/(default)/documents`;
const store = async (s: Session, path: string, body?: unknown) =>
  call(`https://firestore.googleapis.com/v1/${root()}${path}`, body, { Authorization: `Bearer ${await idToken(s)}` });

type Fields = Record<string, { stringValue: string }>;
const fields = (values: Record<string, string>): Fields =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { stringValue: v }]));

async function read(s: Session, path: string): Promise<{ values: Record<string, string>; time: string } | null> {
  try {
    const doc = await store(s, path);
    const values = Object.entries((doc.fields ?? {}) as Fields).map(([k, v]) => [k, v.stringValue]);
    return { values: Object.fromEntries(values), time: doc.updateTime };
  } catch (e) {
    if (e instanceof FirebaseError && e.code === 'NOT_FOUND') return null;
    throw e;
  }
}

export async function getRemote(s: Session): Promise<Remote | null> {
  const doc = await read(s, `/users/${s.uid}`);
  if (!doc) return null;
  const { empty, summary, savedAt, rev, parts } = doc.values;
  return { time: doc.time, empty: empty === 'true', summary, savedAt, rev, parts: Number(parts) };
}

// shortcut: mỗi lần lưu gửi cả bản, tối đa khoảng 4 MB (cỡ 20.000 khoản). Gần chạm mức này thì chuyển sang lưu theo từng năm.
/** Lưu cả bản một lần: hoặc xong hết, hoặc không đổi gì. Máy khác đã lưu sau `remote` thì báo lỗi. Trả về time mới. */
export async function push(s: Session, text: string, info: Pick<Remote, 'empty' | 'summary' | 'savedAt'>, remote: Remote | null): Promise<string> {
  const user = `${root()}/users/${s.uid}`;
  const parts = split(text);
  const rev = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const extra = Array.from({ length: Math.max(0, (remote?.parts ?? 0) - parts.length) }, (_, i) => i + parts.length);
  const { writeResults } = await store(s, ':commit', {
    writes: [
      {
        update: {
          name: user,
          fields: fields({ ...info, empty: String(info.empty), rev, parts: String(parts.length) }),
        },
        currentDocument: remote ? { updateTime: remote.time } : { exists: false },
      },
      ...parts.map((part, i) => ({ update: { name: `${user}/data/${i}`, fields: fields({ rev, text: part }) } })),
      ...extra.map((i) => ({ delete: `${user}/data/${i}` })),
    ],
  });
  return writeResults[0].updateTime;
}

/** Tải cả bản. Máy khác vừa lưu giữa chừng thì báo lỗi để thử lại, không ghép lẫn hai bản. */
export async function pull(s: Session, { parts, rev }: Remote): Promise<string> {
  const names = Array.from({ length: parts }, (_, i) => `${root()}/users/${s.uid}/data/${i}`);
  const found: { found?: { name: string; fields: Fields } }[] = await store(s, ':batchGet', { documents: names });
  return names
    .map((name) => {
      const part = found.find((x) => x.found?.name === name)?.found?.fields;
      if (part?.rev.stringValue !== rev) throw new FirebaseError('ABORTED');
      return part.text.stringValue;
    })
    .join('');
}

export async function getProfile(s: Session): Promise<Profile | null> {
  const doc = await read(s, `/users/${s.uid}/info/profile`);
  return doc && { ...BLANK_PROFILE, ...doc.values };
}

export const saveProfile = (s: Session, profile: Profile) =>
  store(s, ':commit', { writes: [{ update: { name: `${root()}/users/${s.uid}/info/profile`, fields: fields(profile) } }] });

export const savePhoto = (s: Session, id: string, base64: string) =>
  store(s, ':commit', { writes: [{ update: { name: `${root()}/users/${s.uid}/photos/${id}`, fields: fields({ base64 }) } }] });
export const getPhoto = async (s: Session, id: string) => (await read(s, `/users/${s.uid}/photos/${id}`))?.values.base64 ?? null;
export const deletePhotos = (s: Session, ids: string[]) =>
  store(s, ':commit', { writes: ids.map((id) => ({ delete: `${root()}/users/${s.uid}/photos/${id}` })) });

/** Đã bao nhiêu giây từ lần nhập mật khẩu hoặc chọn Google, theo đồng hồ máy chủ ghi trong mã phiên. */
export function loginAge(jwt: string): number {
  const text = atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
  const time = (name: string) => Number(text.match(new RegExp(`"${name}":(\\d+)`))?.[1]);
  return time('iat') - time('auth_time');
}

/** Xoá dữ liệu trên máy chủ rồi xoá tài khoản. Xét lần đăng nhập trước, để không xoá dữ liệu xong mới bị từ chối. */
export async function deleteAccount(s: Session) {
  token = null; // lấy mã mới để biết giờ máy chủ
  const jwt = await idToken(s);
  if (!(loginAge(jwt) < 240)) throw new FirebaseError('CREDENTIAL_TOO_OLD_LOGIN_AGAIN'); // Firebase chỉ cho trong khoảng 5 phút
  const user = `${root()}/users/${s.uid}`;
  const parts = Array.from({ length: (await getRemote(s))?.parts ?? 0 }, (_, i) => `${user}/data/${i}`);
  for (;;) {
    const { documents = [] } = await store(s, `/users/${s.uid}/photos?pageSize=300&mask.fieldPaths=none`); // chỉ lấy tên
    if (documents.length === 0) break;
    await deletePhotos(s, documents.map((d: { name: string }) => d.name.split('/').at(-1)!));
  }
  await store(s, ':commit', { writes: [...parts, `${user}/info/profile`, user].map((name) => ({ delete: name })) });
  await auth('delete', { idToken: jwt });
  token = null;
}
