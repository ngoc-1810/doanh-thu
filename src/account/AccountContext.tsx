import * as Linking from 'expo-linking';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { parseBackup, type Backup } from '../finance/backup';
import { useFinance } from '../finance/FinanceContext';
import { applyRecurring, EMPTY_DATA, toDateString } from '../finance/model';
import { applyTasks, listTasks, onTasksChanged } from '../schedule/store';
import { syncReminders } from '../schedule/sync';
import { hasAccounts } from './config';
import * as firebase from './firebase';
import type { Profile, Session } from './firebase';
import { googleUrl, readReturn } from './google';
import { mergeBackup, toText, withGlobalIds } from './merge';
import { loadPhoto, syncPhotos } from './photos';
import { describe, isEmpty, nextBackup } from './plan';
import { clearSession, loadSession, saveSession } from './session';
import { toSheet } from './sheet';

const SYNC_KEY = 'account-sync';
const PROFILE_KEY = 'account-profile';
const KEPT_KEY = 'account-cat-'; // dữ liệu của tài khoản khác từng dùng trên máy này
const WAIT = 1_000; // gộp các thay đổi liền nhau thành một lần lưu
const RETRY = 15_000;
const LOOK = 5_000; // app đang mở thì cứ 5 giây xem máy khác có đổi gì không

// Lần đồng bộ gần nhất trên máy này: `base` là time, `text` là dữ liệu lúc đó, để biết mỗi bên đã đổi gì. Bản app cũ không có `text`.
// Giữ lại cả khi đăng xuất, để đăng nhập lại thì gộp tiếp được.
type Synced = { uid: string; base: string; text?: string; savedAt: string };

type Account = {
  ready: boolean; // đã đọc xong máy này có đang đăng nhập không
  session: Session | null;
  profile: Profile | null;
  busy: boolean;
  savedAt: string | null;
  error: string | null;
  signIn: (email: string, password: string, name?: string) => Promise<void>;
  /** Mở Safari để chọn tài khoản Google; đăng nhập xong Safari đưa về app. */
  openGoogle: () => Promise<void>;
  /** Xin quyền Google rồi tạo bảng tính từ sổ đang mở. Kết quả báo ở `sheet`. */
  exportSheet: () => Promise<void>;
  sheet: string | null;
  /** Lưu lên tài khoản ngay, không chờ tới ngày đã chọn. */
  backUp: () => void;
  signOut: () => void;
  /** Xoá tài khoản và dữ liệu trên máy chủ. Dữ liệu trong máy vẫn còn. */
  deleteAccount: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  /** Ảnh hoá đơn dạng base64; chưa có trên máy thì tải từ tài khoản. */
  loadPhoto: (id: string) => Promise<string | null>;
};

const AccountContext = createContext<Account | null>(null);

/** Giữ đăng nhập và tự đồng bộ thu chi, lịch với tài khoản. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const { data, update, flush } = useFinance();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(!hasAccounts());

  const [sheet, setSheet] = useState<string | null>(null);
  const [sheetExchange, setSheetExchange] = useState<object | null>(null);

  const finance = useRef(data);
  const current = useRef<Session | null>(null);
  const synced = useRef<Synced | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<void>>(Promise.resolve());
  const unsaved = useRef(false); // có thay đổi đang chờ tới ngày sao lưu

  const open = (s: Session, last: Synced | null) => {
    current.current = s;
    synced.current = last?.uid === s.uid ? last : null;
    setSession(s);
    setSavedAt(synced.current?.savedAt ?? null);
    setError(null);
  };
  const signOut = () => {
    clearTimeout(timer.current);
    current.current = null;
    setSession(null);
    setProfile(null);
    Promise.all([clearSession(), Storage.removeItem(PROFILE_KEY)]).catch(console.error);
  };
  const keepProfile = (next: Profile) => {
    setProfile(next);
    Storage.setItem(PROFILE_KEY, JSON.stringify(next)).catch(console.error);
  };

  const snapshot = async (): Promise<Backup> => ({ finance: finance.current!, tasks: await listTasks() });

  /** Đưa máy này từ `before` sang `after`. Phần vừa ghi thêm trong lúc chờ mạng được gộp vào, không bị đè. */
  const apply = async (before: Backup, after: Backup) => {
    await applyTasks(before.tasks, after.tasks);
    update((now) => {
      const merged = mergeBackup({ ...before, tasks: [] }, { finance: now, tasks: [] }, { ...after, tasks: [] });
      return (finance.current = applyRecurring(merged.finance, toDateString(new Date())));
    });
    syncReminders().catch(console.error); // tab Lịch sẽ báo nếu chưa đặt được lời nhắc
  };

  const syncNow = async (): Promise<void> => {
    const s = current.current;
    if (!s || !finance.current) return;
    const left = () => current.current?.uid !== s.uid; // đã đăng xuất trong lúc chờ mạng
    const before = await snapshot();
    const local = withGlobalIds(before);
    if (local !== before) await apply(before, local);
    const text = toText(local);
    const last = synced.current;
    const remote = await firebase.getRemote(s);
    if (!remote && last) await firebase.isVerified(s); // máy khác vừa xoá tài khoản thì dừng ở đây, không lưu lại lên
    if (left()) return;

    const done = async (base: string, of: string, time: string) => {
      // Dữ liệu phải nằm trên máy trước mốc này. Ngược lại mà app bị tắt giữa chừng thì lần sau tưởng người dùng đã xoá.
      await flush();
      synced.current = { uid: s.uid, base, text: of, savedAt: time };
      setSavedAt(time);
      await Storage.setItem(SYNC_KEY, JSON.stringify(synced.current));
    };

    if (remote && (remote.time !== last?.base || last.text === undefined)) {
      const theirs = withGlobalIds(parseBackup(await firebase.pull(s, remote)));
      if (left()) return;
      const base = last?.text !== undefined ? parseBackup(last.text) : last?.base === remote.time ? theirs : null;
      await apply(local, !base && isEmpty(local) ? theirs : mergeBackup(base, local, theirs));
      await done(remote.time, toText(theirs), remote.savedAt);
      return left() ? undefined : syncNow(); // gửi phần chỉ có ở máy này
    }
    if (!remote || text !== last?.text) {
      const time = new Date().toISOString();
      const base = await firebase.push(s, text, { empty: isEmpty(local), summary: describe(local), savedAt: time }, remote);
      if (left()) return;
      await done(base, text, time);
    }
    await syncPhotos(s, finance.current);
  };

  /** Người dùng chọn sao lưu cách vài ngày và chưa tới ngày. */
  const waiting = () => (nextBackup(finance.current?.backupEvery, synced.current?.savedAt) ?? '') > new Date().toISOString();
  const changed = () => {
    if (waiting()) unsaved.current = true;
    else schedule(WAIT);
  };

  // Chạy lần lượt, hai lần đồng bộ chồng nhau có thể lấy nhầm bản cũ.
  const sync = () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    running.current = running.current.then(async () => {
      if (!current.current) return;
      setBusy(true);
      try {
        unsaved.current = false;
        await syncNow();
        setError(null);
      } catch (e) {
        if (firebase.isExpired(e)) signOut();
        setError((e as Error).message);
        if (firebase.isOutdated(e)) schedule(WAIT);
        else if (current.current) schedule(RETRY);
      }
      setBusy(false);
    });
  };
  const schedule = (ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => sync(), ms);
  };
  /** Chỉ hỏi máy chủ có bản mới không, có thì mới đồng bộ. Lỗi mạng ở đây không cần báo. */
  const look = async () => {
    const s = current.current;
    if (!s || timer.current !== undefined || AppState.currentState !== 'active') return;
    const remote = await firebase.getRemote(s).catch(() => undefined);
    if (remote !== undefined && current.current === s && remote?.time !== synced.current?.base) sync();
  };
  const latest = useRef({ sync, look, changed, waiting });
  useEffect(() => {
    latest.current = { sync, look, changed, waiting };
  });

  // Đọc phiên đăng nhập đã lưu trên máy.
  useEffect(() => {
    if (!hasAccounts()) return;
    Promise.all([loadSession(), Storage.getItem(SYNC_KEY), Storage.getItem(PROFILE_KEY)])
      .then(([saved, last, info]) => {
        if (!saved || current.current) return;
        open(saved, last && JSON.parse(last));
        if (info) setProfile(JSON.parse(info));
        // Máy khác có thể đã sửa hồ sơ. Mất mạng thì dùng bản trên máy.
        firebase.getProfile(saved).then((fresh) => fresh && current.current === saved && keepProfile(fresh)).catch(() => {});
      })
      .catch(console.error) // coi như chưa đăng nhập, dữ liệu trên máy không đổi
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    finance.current = data;
    if (data && session) latest.current.changed();
  }, [data, session]);

  useEffect(() => {
    if (!session) return;
    const stop = onTasksChanged(() => latest.current.changed());
    // Rời app thì lưu ngay, mở lại thì xem máy khác có lưu gì mới không.
    const app = AppState.addEventListener('change', (state) => state !== 'inactive' && !latest.current.waiting() && latest.current.sync());
    const looking = setInterval(() => (unsaved.current && !latest.current.waiting() ? latest.current.sync() : latest.current.look()), LOOK);
    return () => {
      stop();
      app.remove();
      clearInterval(looking);
      clearTimeout(timer.current);
    };
  }, [session]);

  /** Người khác đăng nhập trên máy này: cất dữ liệu của người trước, để hai tài khoản không bao giờ lẫn vào nhau. */
  const changeOwner = async (last: Synced, uid: string): Promise<string | null> => {
    if (!finance.current) throw new Error('Chưa đọc được dữ liệu trên máy. Hãy đóng app rồi mở lại.');
    const before = await snapshot();
    if (!isEmpty(before)) await Storage.setItem(KEPT_KEY + last.uid, JSON.stringify({ ...before, synced: last }));
    // Lỡ bị tắt giữa chừng thì lần sau gộp như chưa từng đồng bộ, không xoá gì trên tài khoản.
    await Storage.setItem(SYNC_KEY, JSON.stringify({ uid: last.uid, base: '', savedAt: last.savedAt }));
    const kept = await Storage.getItem(KEPT_KEY + uid);
    const mine: Backup & { synced?: Synced } = kept ? JSON.parse(kept) : { finance: EMPTY_DATA, tasks: [] };
    await applyTasks(before.tasks, mine.tasks);
    update(() => (finance.current = mine.finance));
    await flush();
    const next = mine.synced ? JSON.stringify(mine.synced) : null;
    await (next ? Storage.setItem(SYNC_KEY, next) : Storage.removeItem(SYNC_KEY));
    await Storage.removeItem(KEPT_KEY + uid);
    return next;
  };

  /** from: tên và ảnh để điền vào chỗ còn trống của thông tin cá nhân. */
  const enter = async (s: Session, from: Partial<Profile> = {}) => {
    await running.current; // lần đồng bộ của tài khoản trước còn dở
    let last = await Storage.getItem(SYNC_KEY);
    if (last && JSON.parse(last).uid !== s.uid) last = await changeOwner(JSON.parse(last), s.uid);
    await saveSession(s);
    // Lưu tên trước khi vào app, để thoát app ngay sau khi đăng ký cũng không mất.
    let info: Profile | null = null;
    let problem: string | null = null;
    try {
      const old = await firebase.getProfile(s);
      const next = { ...firebase.BLANK_PROFILE, ...old };
      next.name ||= from.name ?? '';
      next.avatar ||= from.avatar ?? '';
      if (next.name !== (old?.name ?? '') || next.avatar !== (old?.avatar ?? '')) await firebase.saveProfile(s, next);
      info = next;
    } catch (e) {
      problem = (e as Error).message; // vẫn vào được tài khoản, chỉ thiếu thông tin cá nhân
    }
    open(s, last && JSON.parse(last));
    if (info) keepProfile(info);
    setError(problem);
    sync();
  };
  const signIn: Account['signIn'] = async (email, password, name) =>
    enter(await firebase.signIn(email, password, name !== undefined), { name });

  const finishGoogle = async (url: string | null) => {
    try {
      const back = url && (await readReturn(url));
      if (!back) return;
      if (back.sheet) return setSheetExchange(back.exchange);
      setBusy(true);
      const { session: s, ...from } = await firebase.signInGoogle(back.exchange);
      await enter(s, from);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!hasAccounts()) return;
    Linking.getInitialURL().then(finishGoogle).catch(console.error); // iPhone đã đóng app trong lúc ở Safari
    const back = Linking.addEventListener('url', ({ url }) => finishGoogle(url));
    return () => back.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ nghe một lần, hàm chỉ dùng ref và setState
  }, []);
  const openGoogle = async () => {
    setError(null);
    await Linking.openURL(await googleUrl());
  };

  const exportSheet = async () => {
    setSheet(null);
    await Linking.openURL(await googleUrl(true));
  };
  // iPhone có thể đã đóng app trong lúc ở Safari, nên phải chờ đọc xong dữ liệu mới tạo bảng.
  useEffect(() => {
    if (!sheetExchange || !data) return;
    setSheetExchange(null);
    setSheet('Đang tạo bảng tính...');
    firebase.createSheet(sheetExchange, toSheet(data))
      .then(async (link) => {
        setSheet('Đã tạo bảng tính trong Google Drive.');
        await Linking.openURL(link);
      })
      .catch((e) => setSheet((e as Error).message));
  }, [sheetExchange, data]);

  const deleteAccount = () => {
    clearTimeout(timer.current);
    // Xếp sau lần lưu đang chạy, để nó không lưu lại dữ liệu vừa xoá.
    const work = running.current.then(async () => {
      await firebase.deleteAccount(current.current!);
      signOut();
      await Storage.removeItem(SYNC_KEY);
    });
    running.current = work.catch(() => {});
    return work;
  };

  const saveProfile = async (next: Profile) => {
    await firebase.saveProfile(current.current!, next);
    keepProfile(next);
  };

  return (
    <AccountContext
      value={{ ready, session, profile, busy, savedAt, error, signIn, openGoogle, exportSheet, sheet, backUp: () => schedule(WAIT), signOut, deleteAccount, saveProfile, loadPhoto: (id) => loadPhoto(current.current, id) }}
    >
      {children}
    </AccountContext>
  );
}

export function useAccount(): Account {
  const account = useContext(AccountContext);
  if (!account) throw new Error('useAccount phải nằm trong AccountProvider.');
  return account;
}
