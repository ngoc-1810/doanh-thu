import { MAX_AMOUNT } from './model';

export type Operator = '+' | '−' | '×';
export type Pending = { left: number; operator: Operator } | null; // phép tính đang chờ số thứ hai

/** Kết quả hiện tại. Chưa gõ số thứ hai thì giữ số đầu; không âm và không vượt mức tối đa. */
export function calculate(pending: Pending, right: number): number {
  if (!pending) return right;
  const { left, operator } = pending;
  if (right === 0) return left;
  const result = operator === '+' ? left + right : operator === '−' ? left - right : left * right;
  return Math.min(Math.max(result, 0), MAX_AMOUNT);
}
