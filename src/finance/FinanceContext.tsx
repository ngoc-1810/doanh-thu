import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { cleanPhotos } from './photo';
import { applyRecurring, parseSaved, toDateString, type FinanceData } from './model';
import { tidyTrash } from './trash';

const STORAGE_KEY = 'finance';
const UNSAVED = 'Chưa lưu được thay đổi vào máy. Hãy kiểm tra bộ nhớ còn trống.';

type Finance = {
  data: FinanceData | null; // null khi đang đọc hoặc đọc lỗi
  error: string | null;
  /** Áp dụng thay đổi rồi lưu. Lỗi nhập liệu được ném ra cho form xử lý. */
  update: (change: (data: FinanceData) => FinanceData) => void;
  /** Chờ mọi thay đổi nằm hẳn trên máy; chưa lưu được thì ném lỗi. */
  flush: () => Promise<void>;
};

const FinanceContext = createContext<Finance | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<FinanceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<FinanceData | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const unsaved = useRef(false);

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((json) => {
        latest.current = parseSaved(json);
        setData(latest.current);
        recordDue();
        cleanPhotos(latest.current).catch(console.error);
      })
      .catch(() =>
        setError('Không đọc được dữ liệu thu chi. Dữ liệu cũ vẫn còn trên máy. Hãy đóng app rồi mở lại.'),
      );
    // App có thể nằm nền nhiều ngày, nên mở lại cũng phải ghi khoản lặp lại tới hạn.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && latest.current) recordDue();
    });
    return () => subscription.remove();
  }, []);

  const recordDue = () => {
    const today = toDateString(new Date());
    const due = (d: FinanceData) => tidyTrash(applyRecurring(d, today), today);
    if (due(latest.current!) !== latest.current) update(due);
  };

  const update: Finance['update'] = (change) => {
    // Màn hình chỉ hiện form khi đã có data; báo lỗi rõ nếu có nơi khác gọi quá sớm.
    if (!latest.current) throw new Error('Chưa có dữ liệu thu chi nên chưa ghi được.');
    const next = change(latest.current);
    latest.current = next;
    setData(next);
    // Lưu lần lượt để bản cũ không ghi đè bản mới.
    saving.current = saving.current
      .then(() => Storage.setItem(STORAGE_KEY, JSON.stringify(next)))
      .then(() => {
        unsaved.current = false;
        setError(null);
      })
      .catch(() => {
        unsaved.current = true;
        setError(UNSAVED);
      });
  };

  const flush = async () => {
    await saving.current;
    if (unsaved.current) throw new Error(UNSAVED);
  };

  return <FinanceContext value={{ data, error, update, flush }}>{children}</FinanceContext>;
}

export function useFinance(): Finance {
  const finance = useContext(FinanceContext);
  if (!finance) throw new Error('useFinance phải nằm trong FinanceProvider.');
  return finance;
}
