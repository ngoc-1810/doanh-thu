import { loan, savingInterest } from './interest';

test('gửi 100 triệu, 6% mỗi năm, 6 tháng thì lãi 3 triệu', () => {
  expect(savingInterest(100_000_000, 6, 6)).toBe(3_000_000);
});

test('trả góp: trả đủ số tháng thì hết nợ, không lãi thì chia đều', () => {
  const { monthly, interest } = loan(20_000_000, 18, 12);
  let debt = 20_000_000;
  for (let i = 0; i < 12; i++) debt = debt * 1.015 - monthly;
  expect(Math.abs(debt)).toBeLessThan(12); // chỉ lệch vì làm tròn đồng
  expect(Math.abs(monthly * 12 - 20_000_000 - interest)).toBeLessThan(12);
  expect(loan(12_000_000, 0, 12)).toEqual({ monthly: 1_000_000, interest: 0 });
});
