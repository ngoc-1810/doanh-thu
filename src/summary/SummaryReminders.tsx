import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useFinance } from '../finance/FinanceContext';
import { syncReminders } from './schedule';

/** Giữ thông báo tổng kết khớp với giao dịch. Đặt một lần bên trong FinanceProvider. */
export function SummaryReminders() {
  const { data } = useFinance();

  useEffect(() => {
    if (!data) return;
    const sync = () => {
      syncReminders(data).catch((e) => console.warn('Chưa đặt được thông báo tổng kết', e));
    };
    sync();
    // Mở lại app thì đặt tiếp cho các kỳ sau, và nhận quyền thông báo vừa được bật trong Cài đặt.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [data]);

  return null;
}
