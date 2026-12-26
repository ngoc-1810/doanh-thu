import * as Linking from 'expo-linking';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { applyBackup, parseBackup, type Backup } from '../finance/backup';
import { useFinance } from '../finance/FinanceContext';
import { listTasks, onTasksChanged } from '../schedule/store';
import { hasAccounts } from './config';
import * as firebase from './firebase';
import type { Profile, Session } from './firebase';
import { googleUrl, readReturn } from './google';
import { loadPhoto, syncPhotos } from './photos';
import { toSheet } from './sheet';
import { decide, describe, digest, isEmpty } from './plan';

const SESSION_KEY = 'account';
const SYNC_KEY = 'account-sync';
const PROFILE_KEY = 'account-profile';
const WAIT = 3_000; // gộp các thay đổi liền nhau thành một lần lưu
const RETRY = 60_000;

// Lần đồng bộ gần nhất trên máy này. Giữ lại cả khi đăng xuất, để đăng nhập lại cùng tài khoản không phải hỏi.
type Synced = { uid: string; base: string; digest: string; savedAt: string };
/** Hai bên đều có dữ liệu khác nhau, phải hỏi người dùng. */
type Choice = { local: string; remote: string; savedAt: string };

type Account = {
  session: Session | null;
  profile: Profile | null;
  busy: boolean;
  savedAt: string | null;
  error: string | null;
  choice: Choice | null;
  signIn: (email: string, password: string, name?: string) => Promise<void>;
  /** Mở Safari để chọn tài khoản Google; đăng nhập xong Safari đưa về app. */
  openGoogle: () => Promise<void>;
  /** Xin quyền Google rồi tạo bảng tính từ sổ đang mở. Kết quả báo ở `sheet`. */
  exportSheet: () => Promise<void>;
  sheet: string | null;
  signOut: () => void;
  /** Xoá tài khoản và dữ liệu trên máy chủ. Dữ liệu trong máy vẫn còn. */
  deleteAccount: () => Promise<void>;
  saveProfile: (profile: Profile) => Promise<void>;
  /** Không có `side` thì tự xét; có thì theo lựa chọn của người dùng. */
  sync: (side?: 'push' | 'pull') => void;
  /** Ảnh hoá đơn dạng base64; chưa có trên máy thì tải từ tài khoản. */
  loadPhoto: (id: string) => Promise<string | null>;
};

const AccountContext = createContext<Account | null>(null);

/** Giữ đăng nhập và tự đồng bộ thu chi, lịch với tài khoản. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const { data, update } = useFinance();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);

  const [sheet, setSheet] = useState<string | null>(null);
  const [sheetExchange, setSheetExchange] = useState<object | null>(null);

  const finance = useRef(data);
  const current = useRef<Session | null>(null);
  const synced = useRef<Synced | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<void>>(Promise.resolve());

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
    setChoice(null);
    Promise.all([Storage.removeItem(SESSION_KEY), Storage.removeItem(PROFILE_KEY)]).catch(console.error);
  };
  const keepProfile = (next: Profile) => {
    setProfile(next);
    Storage.setItem(PROFILE_KEY, JSON.stringify(next)).catch(console.error);
  };

  const snapshot = async (): Promise<Backup> => ({ finance: finance.current!, tasks: await listTasks() });

  const syncNow = async (side?: 'push' | 'pull') => {
    const s = current.current;
    if (!s || !finance.current) return;
    const left = () => current.current?.uid !== s.uid; // đã đăng xuất trong lúc chờ mạng
    const local = await snapshot();
    const text = JSON.stringify(local);
    const mark = digest(text);
    const last = synced.current;
    const remote = await firebase.getRemote(s);
    if (!remote && last) await firebase.isVerified(s); // máy khác vừa xoá tài khoản thì dừng ở đây, không lưu lại lên
    if (left()) return;
    const localEmpty = isEmpty(local);
    const action = side ?? decide({ base: last?.base, changed: mark !== last?.digest, localEmpty, remote });

    const done = async (base: string, of: string, time: string) => {
      synced.current = { uid: s.uid, base, digest: of, savedAt: time };
      setSavedAt(time);
      setChoice(null);
      await Storage.setItem(SYNC_KEY, JSON.stringify(synced.current));
    };

    if (action === 'ask') {
      return setChoice({ local: describe(local), remote: remote!.summary, savedAt: remote!.savedAt });
    }
    if (action === 'push') {
      const time = new Date().toISOString();
      const base = await firebase.push(s, text, { empty: localEmpty, summary: describe(local), savedAt: time }, remote);
      if (!left()) await done(base, mark, time);
    } else if (action === 'pull' && remote) {
      const next = parseBackup(await firebase.pull(s, remote));
      // Vừa ghi thêm trong lúc tải thì xét lại từ đầu, để không làm mất phần vừa ghi.
      if (left()) return;
      if (JSON.stringify(await snapshot()) !== text) return schedule(WAIT);
      finance.current = await applyBackup(next, update);
      await done(remote.time, digest(JSON.stringify(await snapshot())), remote.savedAt);
    } else {
      setChoice(null);
    }
    if (!left()) await syncPhotos(s, finance.current);
  };

  // Chạy lần lượt, hai lần đồng bộ chồng nhau có thể lấy nhầm bản cũ.
  const sync = (side?: 'push' | 'pull') => {
    clearTimeout(timer.current);
    running.current = running.current.then(async () => {
      if (!current.current) return;
      setBusy(true);
      try {
        await syncNow(side);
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
  const latest = useRef({ sync, schedule });
  useEffect(() => {
    latest.current = { sync, schedule };
  });

  // Đọc phiên đăng nhập đã lưu trên máy.
  useEffect(() => {
    if (!hasAccounts()) return;
    Promise.all([Storage.getItem(SESSION_KEY), Storage.getItem(SYNC_KEY), Storage.getItem(PROFILE_KEY)])
      .then(([saved, last, info]) => {
        if (!saved || current.current) return;
        open(JSON.parse(saved), last && JSON.parse(last));
        if (info) setProfile(JSON.parse(info));
      })
      .catch(console.error); // coi như chưa đăng nhập, dữ liệu trên máy không đổi
  }, []);

  useEffect(() => {
    finance.current = data;
    if (data && session) latest.current.schedule(WAIT);
  }, [data, session]);

  useEffect(() => {
    if (!session) return;
    const stop = onTasksChanged(() => latest.current.schedule(WAIT));
    // Rời app thì lưu ngay, mở lại thì xem máy khác có lưu gì mới không.
    const app = AppState.addEventListener('change', (state) => state !== 'inactive' && latest.current.sync());
    return () => {
      stop();
      app.remove();
      clearTimeout(timer.current);
    };
  }, [session]);

  /** from: tên và ảnh để điền vào chỗ còn trống của thông tin cá nhân. */
  const enter = async (s: Session, from: Partial<Profile> = {}) => {
    const last = await Storage.getItem(SYNC_KEY);
    await Storage.setItem(SESSION_KEY, JSON.stringify(s));
    open(s, last && JSON.parse(last));
    try {
      const old = await firebase.getProfile(s);
      const info = { ...firebase.BLANK_PROFILE, ...old };
      info.name ||= from.name ?? '';
      info.avatar ||= from.avatar ?? '';
      if (info.name !== (old?.name ?? '') || info.avatar !== (old?.avatar ?? '')) await firebase.saveProfile(s, info);
      keepProfile(info);
    } catch (e) {
      setError((e as Error).message); // đã vào được tài khoản, chỉ thiếu thông tin cá nhân
    }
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
      value={{ session, profile, busy, savedAt, error, choice, signIn, openGoogle, exportSheet, sheet, signOut, deleteAccount, saveProfile, sync, loadPhoto: (id) => loadPhoto(current.current, id) }}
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
