import { MAX_AMOUNT } from './model';

/**
 * Đọc số có phần lẻ, bàn phím tiếng Việt gõ dấu phẩy còn tiếng Anh gõ dấu chấm.
 * shortcut: dấu cuối có đúng 3 chữ số theo sau là dấu ngăn hàng nghìn, nên 18,455 thành 18455; đổi khi có người cần 3 số lẻ.
 */
export function parseDecimal(text: string): number {
  const parts = text.replace(/[^\d.,]/g, '').split(/[.,]/);
  const last = parts.length > 1 ? parts.pop()! : '';
  const whole = parts.join('');
  return Number(last.length === 3 && Number(whole) > 0 ? whole + last : `${whole || 0}.${last || 0}`);
}

export const toVnd = (amount: number, rate: number) => Math.min(Math.round(amount * rate), MAX_AMOUNT);
