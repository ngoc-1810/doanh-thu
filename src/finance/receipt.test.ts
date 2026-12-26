import { readReceipt } from './receipt';

// Mỗi phần tử là một dòng chữ chép từ hóa đơn.
const read = (...rows: string[][]) => readReceipt(rows.map((row) => row.join(' ')).join('\n'), '2026-12-25');

test('hóa đơn siêu thị: lấy tổng cộng, không lấy tiền khách đưa', () => {
  expect(
    read(
      ['17/11/2026 18:24'], ['Sữa tươi', '32.000'], ['Tạm tính', '131.000'], ['Tổng cộng', '131.000'],
      ['Tiền khách đưa', '200.000'], ['Tiền thừa', '69.000'],
    ),
  ).toMatchObject({ amount: 131_000, date: '2026-11-17' });
});

test('có giảm giá thì lấy số phải thanh toán, bỏ qua dòng hình thức thanh toán', () => {
  expect(
    read(
      ['Ngày: 5-12-26'], ['TONG TIEN HANG', '150,000'], ['Giảm giá', '-19,000'],
      ['Tổng thanh toán', '131,000 đ'], ['Hình thức thanh toán: tiền mặt', '500,000'],
    ),
  ).toMatchObject({ amount: 131_000, date: '2026-12-05' });
});

test('số tiền nằm dưới nhãn, viết liền, hoặc có phần lẻ', () => {
  expect(read(['TỔNG CỘNG'], ['1.250.000']).amount).toBe(1_250_000);
  expect(read(['Total', '45000']).amount).toBe(45_000);
  expect(read(['Tổng tiền', '85,000.00']).amount).toBe(85_000);
});

test('không chắc thì để trống, không đoán bừa', () => {
  expect(read(['ĐT: 0901234567'], ['Mã HĐ 20261225001'], ['Ngày 31/02/2026'])).toMatchObject({ amount: null, date: null });
  expect(read(['Hạn dùng 30/12/2027'], ['Tổng số lượng', '12.000']).date).toBeNull();
  expect(read(['Tổng số lượng', '12.000']).amount).toBeNull();
  expect(read()).toMatchObject({ amount: null, date: null });
});

test('tên cửa hàng: dòng chữ đầu tiên, bỏ qua tiêu đề và dòng có số', () => {
  expect(read(['HÓA ĐƠN BÁN HÀNG'], ['KOMOREBI MART'], ['17/11/2026']).store).toBe('KOMOREBI MART');
  expect(read(['17/11/2026 18:24'], ['Sữa tươi', '32.000'], ['Trứng', '9.000'], ['Tổng cộng', '41.000']).store).toBe('');
});

test('nhãn và số chép thành hai cột rời thì không đoán', () => {
  expect(read(['Sữa'], ['Tổng cộng'], ['32.000'], ['41.000']).amount).toBeNull();
});

test('tổng tiền ghi kèm "đã gồm thuế" vẫn là tổng, dòng tiền thuế thì không', () => {
  expect(read(['Tổng tiền thuế GTGT', '12.000'], ['Tổng cộng (đã bao gồm VAT)', '131.000']).amount).toBe(131_000);
  expect(read(['Tổng tiền (gồm thuế GTGT)', '131.000'], ['Thuế VAT', '12.000']).amount).toBe(131_000);
});
