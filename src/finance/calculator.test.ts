import { calculate } from './calculator';
import { MAX_AMOUNT } from './model';

test('cộng trừ nhân số tiền, chưa gõ số thứ hai thì giữ số đầu', () => {
  expect(calculate(null, 45_000)).toBe(45_000);
  expect(calculate({ left: 45_000, operator: '+' }, 20_000)).toBe(65_000);
  expect(calculate({ left: 45_000, operator: '−' }, 50_000)).toBe(0);
  expect(calculate({ left: 45_000, operator: '×' }, 3)).toBe(135_000);
  expect(calculate({ left: 45_000, operator: '×' }, 0)).toBe(45_000);
  expect(calculate({ left: MAX_AMOUNT, operator: '×' }, 9)).toBe(MAX_AMOUNT);
});
