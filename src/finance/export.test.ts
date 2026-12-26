import { toCsv } from './export';
import { addDebt, addTransaction, addTransfer, EMPTY_DATA } from './model';

test('CSV có đủ thu chi, chuyển tiền, vay nợ; dấu ngoặc kép và dấu phẩy không làm vỡ cột', () => {
  let data = addTransaction(EMPTY_DATA, {
    kind: 'expense', amount: 50_000, wallet: 'cash', categoryId: 'sua', note: 'Hộp "to", 1 lít', date: '2026-01-03',
  });
  data = addTransfer(data, { from: 'cash', to: 'account', amount: 10_000, note: '', date: '2026-01-02' });
  data = addDebt(data, { type: 'borrow', person: 'Nam', amount: 20_000, wallet: 'cash', note: '', date: '2026-01-01' });
  expect(toCsv(data)).toBe(
    '\uFEFF"Ngày","Loại","Khoản","Ví","Số tiền","Ghi chú","Mục lớn","Địa điểm","Đi với"\r\n' +
      '"03/01/2026","Chi","Sữa","Tiền mặt","-50000","Hộp ""to"", 1 lít","","",""\r\n' +
      '"02/01/2026","Chuyển tiền","Chuyển tiền","Tiền mặt → Tài khoản","10000","","","",""\r\n' +
      '"01/01/2026","Vay nợ","Đi vay: Nam","Tiền mặt","20000","","","",""\r\n',
  );
});
