import Storage from 'expo-sqlite/kv-store';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { parseSaved, type FinanceData } from './model';

const STORAGE_KEY = 'finance';

type Finance = {
  data: FinanceData | null; // null khi đang đọc hoặc đọc lỗi
  error: string | null;
  /** Áp dụng thay đổi rồi lưu. Lỗi nhập liệu được ném ra cho form xử lý. */
  update: (change: (data: FinanceData) => FinanceData) => void;
};

const FinanceContext = createContext<Finance | null>(null);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<FinanceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<FinanceData | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    Storage.getItem(STORAGE_KEY)
      .then((json) => {
        latest.current = parseSaved(json);
        setData(latest.current);
      })
      .catch(() =>
        setError('Không đọc được dữ liệu thu chi. Dữ liệu cũ vẫn còn trên máy. Hãy đóng app rồi mở lại.'),
      );
  }, []);

  const update: Finance['update'] = (change) => {
    // Màn hình chỉ hiện form khi đã có data; báo lỗi rõ nếu có nơi khác gọi quá sớm.
    if (!latest.current) throw new Error('Chưa có dữ liệu thu chi nên chưa ghi được.');
    const next = change(latest.current);
    latest.current = next;
    setData(next);
    // Lưu lần lượt để bản cũ không ghi đè bản mới.
    saving.current = saving.current
      .then(() => Storage.setItem(STORAGE_KEY, JSON.stringify(next)))
      .then(() => setError(null))
      .catch(() => setError('Chưa lưu được thay đổi vào máy. Hãy kiểm tra bộ nhớ còn trống.'));
  };

  return <FinanceContext value={{ data, error, update }}>{children}</FinanceContext>;
}

export function useFinance(): Finance {
  const finance = useContext(FinanceContext);
  if (!finance) throw new Error('useFinance phải nằm trong FinanceProvider.');
  return finance;
}
