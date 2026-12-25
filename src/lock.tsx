import Storage from 'expo-sqlite/kv-store';
import { authenticateAsync, getEnrolledLevelAsync, SecurityLevel } from 'expo-local-authentication';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

const STORAGE_KEY = 'lock';
const AWAY_LIMIT = 60_000; // Rời app ngắn hơn mức này thì không hỏi lại, để đang ghi dở không bị ngắt.

type Lock = {
  enabled: boolean;
  locked: boolean;
  unlock: () => Promise<void>;
  /** Bật hoặc tắt khóa. Trả về câu báo lỗi, hoặc null khi xong. */
  setEnabled: (enabled: boolean) => Promise<string | null>;
};

const Context = createContext<Lock>({
  enabled: false, locked: false, unlock: async () => {}, setEnabled: async () => null,
});
export const useLock = () => useContext(Context);

/** Face ID, vân tay, hoặc mật mã của điện thoại khi hai cách kia không được. */
const authenticate = async () => (await authenticateAsync({ promptMessage: 'Mở khóa app Quản lý' })).success;

export function LockProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(false);
  const [locked, setLocked] = useState(true); // Khóa cho tới khi đọc xong cài đặt, để số tiền không kịp hiện ra.
  const enabledRef = useRef(false);

  const change = (value: boolean) => {
    enabledRef.current = value;
    setEnabledState(value);
  };

  const unlock = async () => {
    try {
      // Điện thoại đã bỏ mật mã thì không còn gì để xác nhận; giữ khóa sẽ nhốt luôn người dùng ở ngoài.
      if ((await getEnrolledLevelAsync()) === SecurityLevel.NONE || (await authenticate())) setLocked(false);
    } catch (e) {
      console.warn('Chưa mở khóa được', e);
    }
  };

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((saved) => saved === '1')
      .catch(() => true)
      .then((on) => {
        change(on);
        if (on) unlock();
        else setLocked(false);
      });

    let leftAt: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt = Date.now();
      if (state !== 'active' || leftAt === null) return;
      const away = Date.now() - leftAt;
      leftAt = null;
      if (enabledRef.current && away > AWAY_LIMIT) {
        setLocked(true);
        unlock();
      }
    });
    return () => subscription.remove();
  }, []);

  const setEnabled = async (value: boolean) => {
    try {
      if (value) {
        if ((await getEnrolledLevelAsync()) === SecurityLevel.NONE) {
          return 'Hãy đặt mật mã hoặc Face ID cho điện thoại trước.';
        }
        if (!(await authenticate())) return 'Chưa xác nhận được nên khóa chưa bật.';
      }
      await Storage.setItem(STORAGE_KEY, value ? '1' : '0');
      change(value);
      return null;
    } catch {
      return 'Chưa đổi được cài đặt khóa. Hãy thử lại.';
    }
  };

  return <Context value={{ enabled, locked, unlock, setEnabled }}>{children}</Context>;
}
